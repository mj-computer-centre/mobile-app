-- Progress: which videos a student watched and how far, and which PDFs they opened (LTR-02).
-- The app uses it to start a video where the student left it and to show what is done; staff see
-- it per student on the admin Students page. Tests already keep their own record (test_attempts).

create table public.lesson_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  -- The course it was last opened from, so "Continue" opens it in the same place.
  course_id uuid references public.courses (id) on delete set null,
  -- Videos: where the student was, and the video's length as the player reported it.
  position_seconds integer not null default 0 check (position_seconds >= 0),
  duration_seconds integer check (duration_seconds > 0),
  -- A video watched to 90 % or further, or a PDF opened. Never cleared once set.
  completed_at timestamptz,
  first_opened_at timestamptz not null default now(),
  last_opened_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create index lesson_progress_recent_idx on public.lesson_progress (user_id, last_opened_at desc);
create index lesson_progress_lesson_idx on public.lesson_progress (lesson_id);

alter table public.lesson_progress enable row level security;
revoke all on public.lesson_progress from anon, authenticated;
-- Reading only: every write goes through record_lesson_progress, which decides what "watched" is.
grant select on public.lesson_progress to authenticated;
grant all on public.lesson_progress to service_role;

create policy "lesson_progress: own rows, all for staff" on public.lesson_progress
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));

-- Records that the signed-in student opened a lesson, and for a video how far they are.
-- Called when a video or PDF opens, every few seconds while a video plays, and when it stops.
create function public.record_lesson_progress(
  p_lesson_id uuid,
  p_course_id uuid default null,
  p_position_seconds integer default 0,
  p_duration_seconds integer default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_kind public.lesson_kind;
  v_duration integer := nullif(greatest(coalesce(p_duration_seconds, 0), 0), 0);
  v_position integer := greatest(coalesce(p_position_seconds, 0), 0);
  v_done boolean;
begin
  if v_user is null then
    perform private.fail('not_signed_in');
  end if;
  -- Only what this person may open counts (row-level security decides that for the lessons).
  select l.kind into v_kind from public.lessons l
  where l.id = p_lesson_id and private.lesson_is_visible(l.id);
  if v_kind is null then
    perform private.fail('lesson_not_found');
  end if;
  if p_course_id is not null and p_course_id not in (select private.visible_course_ids()) then
    p_course_id := null;
  end if;
  if v_duration is not null then
    v_position := least(v_position, v_duration);
  end if;
  v_done := v_kind = 'pdf' or (v_duration is not null and v_position >= v_duration * 0.9);

  insert into public.lesson_progress as lp
    (user_id, lesson_id, course_id, position_seconds, duration_seconds, completed_at)
  values (v_user, p_lesson_id, p_course_id, v_position, v_duration,
          case when v_done then now() end)
  on conflict (user_id, lesson_id) do update set
    course_id = coalesce(excluded.course_id, lp.course_id),
    position_seconds = excluded.position_seconds,
    duration_seconds = coalesce(excluded.duration_seconds, lp.duration_seconds),
    completed_at = coalesce(lp.completed_at, excluded.completed_at),
    last_opened_at = now();
end;
$$;

revoke all on function public.record_lesson_progress(uuid, uuid, integer, integer) from public, anon;
grant execute on function public.record_lesson_progress(uuid, uuid, integer, integer) to authenticated;

-- Admin: every student with what they have done. Runs as the caller: row-level security shows
-- staff every row and a student only their own.
create view public.student_progress
with (security_invoker = true) as
select
  d.id,
  d.full_name,
  d.email,
  d.phone,
  d.city,
  d.interested_course_title,
  d.created_at,
  count(lp.lesson_id) filter (where l.kind = 'video') as videos_started,
  count(lp.lesson_id) filter (where l.kind = 'video' and lp.completed_at is not null) as videos_watched,
  count(lp.lesson_id) filter (where l.kind = 'pdf') as pdfs_opened,
  count(distinct lp.course_id) as courses_opened,
  (select count(*) from public.test_attempts ta where ta.user_id = d.id) as tests_taken,
  greatest(
    max(lp.last_opened_at),
    (select max(ta.started_at) from public.test_attempts ta where ta.user_id = d.id)
  ) as last_active_at
from public.student_directory d
left join public.lesson_progress lp on lp.user_id = d.id
left join public.lessons l on l.id = lp.lesson_id
group by d.id, d.full_name, d.email, d.phone, d.city, d.interested_course_title, d.created_at;

revoke all on public.student_progress from anon, authenticated;
grant select on public.student_progress to authenticated;

-- Admin: one student's progress in each published course, counting every video and PDF in the
-- course's tree (a video watched from another course counts too: it is the same lesson).
create function public.student_course_progress(p_user_id uuid)
returns table (
  course_id uuid,
  title text,
  videos integer,
  videos_watched integer,
  pdfs integer,
  pdfs_opened integer,
  last_opened_at timestamptz
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not (select private.is_staff()) then
    perform private.fail('staff_only');
  end if;
  return query
  with tree as (
    select c.id as course_id, t.item_id, t.lesson_kind, t.notes_id
    from public.courses c
    cross join lateral public.course_tree(c.id) t
    where c.is_published and t.item_type = 'lesson'
  ), items as (
    select tr.course_id, tr.item_id as lesson_id, tr.lesson_kind as kind from tree tr
    union
    select tr.course_id, tr.notes_id, 'pdf'::public.lesson_kind from tree tr where tr.notes_id is not null
  )
  select
    c.id,
    c.title,
    count(i.lesson_id) filter (where i.kind = 'video')::integer,
    count(lp.lesson_id) filter (where i.kind = 'video' and lp.completed_at is not null)::integer,
    count(i.lesson_id) filter (where i.kind = 'pdf')::integer,
    count(lp.lesson_id) filter (where i.kind = 'pdf')::integer,
    max(lp.last_opened_at)
  from public.courses c
  left join items i on i.course_id = c.id
  left join public.lesson_progress lp on lp.lesson_id = i.lesson_id and lp.user_id = p_user_id
  where c.is_published
  group by c.id, c.title, c.sort_order
  order by max(lp.last_opened_at) desc nulls last, c.sort_order, c.title;
end;
$$;

revoke all on function public.student_course_progress(uuid) from public, anon;
grant execute on function public.student_course_progress(uuid) to authenticated;
