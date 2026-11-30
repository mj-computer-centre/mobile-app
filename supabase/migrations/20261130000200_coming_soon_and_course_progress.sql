-- Two additions for the course cards.
--
-- 1. "Coming soon": a published course can be announced before it opens. Its card shows to
--    everyone with a Coming soon mark, but what it holds stays hidden from students and visitors;
--    staff see it, so they can fill it in. Switching Coming soon off opens it. A course inside an
--    open course (DCA inside ADCA) still opens with the course around it.
-- 2. A student's own progress in each course, for the bar on each course card: the staff report
--    `student_course_progress` now also answers a student about themselves, and says how much of
--    each video has been watched, so a half-watched video moves the bar.

alter table public.courses add column coming_soon boolean not null default false;

comment on column public.courses.coming_soon is
  'Shown with a Coming soon mark; what it holds stays hidden from students until this is off.';

-- What a student can reach: open published courses, and every course inside one.
create or replace function private.visible_course_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  with recursive reach (id, depth) as (
    select c.id, 0 from public.courses c where c.is_published and not c.coming_soon
    union
    select ci.child_course_id, r.depth + 1
    from reach r
    join public.course_items ci on ci.course_id = r.id
    where ci.child_course_id is not null and r.depth < 8
  )
  select distinct id from reach;
$$;

-- The same tree for the public website, before sign-in: titles, kinds and lengths only, never a
-- YouTube id or a PDF. Published courses that are open, and published tests only.
create or replace function public.public_course_tree(p_course_id uuid)
returns table (
  key text,
  parent_key text,
  depth integer,
  "position" integer,
  item_type text,
  title text,
  level public.section_level,
  lesson_kind public.lesson_kind,
  duration_seconds integer,
  has_notes boolean,
  test_duration_minutes integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with recursive edges as (
    select 'course'::text as parent_type, ci.course_id as parent_id, ci.id as entry_id, ci.position,
           case
             when ci.child_course_id is not null then 'course'
             when ci.section_id is not null then 'section'
             when ci.lesson_id is not null then 'lesson'
             else 'test'
           end as item_type,
           coalesce(ci.child_course_id, ci.section_id, ci.lesson_id, ci.test_id) as item_id
    from public.course_items ci
    union all
    select 'section', si.section_id, si.id, si.position,
           case
             when si.child_section_id is not null then 'section'
             when si.lesson_id is not null then 'lesson'
             else 'test'
           end,
           coalesce(si.child_section_id, si.lesson_id, si.test_id)
    from public.section_items si
  ),
  tree as (
    select e.entry_id::text as key, null::text as parent_key, 0 as depth, e.position,
           e.item_type, e.item_id
    from edges e
    where e.parent_type = 'course' and e.parent_id = p_course_id
      and exists (select 1 from public.courses pc
                  where pc.id = p_course_id and pc.is_published and not pc.coming_soon)
    union all
    select t.key || '.' || e.entry_id::text, t.key, t.depth + 1, e.position, e.item_type, e.item_id
    from tree t
    join edges e on e.parent_type = t.item_type and e.parent_id = t.item_id
    where t.item_type in ('course', 'section') and t.depth < 8
  )
  select
    t.key, t.parent_key, t.depth, t.position, t.item_type,
    coalesce(c.title, s.title, l.title, x.title),
    s.level,
    l.kind, l.duration_seconds, l.notes_lesson_id is not null,
    x.duration_minutes
  from tree t
  left join public.courses c on t.item_type = 'course' and c.id = t.item_id
  left join public.sections s on t.item_type = 'section' and s.id = t.item_id
  left join public.lessons l on t.item_type = 'lesson' and l.id = t.item_id
  left join public.tests x on t.item_type = 'test' and x.id = t.item_id and x.is_published
  where coalesce(c.id, s.id, l.id, x.id) is not null
  order by t.key;
$$;


-- The outline older builds read: nothing for a course that is coming soon.
create or replace function public.public_course_outline(p_course_id uuid)
returns table (
  unit_position integer,
  unit_title text,
  unit_description text,
  lesson_position integer,
  lesson_title text,
  lesson_kind public.lesson_kind,
  duration_seconds integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select cs.position, s.title, s.description, sl.position, l.title, l.kind, l.duration_seconds
  from public.courses c
  join public.course_sections cs on cs.course_id = c.id
  join public.sections s on s.id = cs.section_id
  left join public.section_lessons sl on sl.section_id = s.id
  left join public.lessons l on l.id = sl.lesson_id
  where c.id = p_course_id and c.is_published and not c.coming_soon
  order by cs.position, sl.position;
$$;

-- The website's numbers count what students can open today: not the courses still to come.
create or replace function public.public_site_stats()
returns table (courses integer, videos integer, notes integer, tests integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*) from public.courses where is_published and not coming_soon)::integer,
    (select count(*) from public.lessons l
       where l.kind = 'video' and private.lesson_is_visible(l.id))::integer,
    (select count(*) from public.lessons l
       where l.kind = 'pdf' and private.lesson_is_visible(l.id))::integer,
    (select count(*) from public.tests where is_published)::integer;
$$;

-- One student's progress in each published course: for staff about anyone, for a student about
-- themselves (the bar on their course cards). Counts every video and PDF in the course's tree,
-- as the caller can see it; a video watched from another course counts too (it is the same
-- lesson). `videos_progress` is how many videos' worth has been watched: a watched video counts
-- 1, one stopped half-way 0.5. The return type changes, so the function is made again.
drop function public.student_course_progress(uuid);

create function public.student_course_progress(p_user_id uuid)
returns table (
  course_id uuid,
  title text,
  videos integer,
  videos_watched integer,
  videos_progress real,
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
  if p_user_id is distinct from auth.uid() and not (select private.is_staff()) then
    perform private.fail('staff_only');
  end if;
  return query
  with tree as (
    select c.id as course_id, t.item_id, t.lesson_kind, t.notes_id, t.duration_seconds
    from public.courses c
    cross join lateral public.course_tree(c.id) t
    where c.is_published and t.item_type = 'lesson'
  ), items as (
    select tr.course_id, tr.item_id as lesson_id, tr.lesson_kind as kind, tr.duration_seconds
    from tree tr
    union
    select tr.course_id, tr.notes_id, 'pdf'::public.lesson_kind, null::integer
    from tree tr where tr.notes_id is not null
  )
  select
    c.id,
    c.title,
    count(i.lesson_id) filter (where i.kind = 'video')::integer,
    count(lp.lesson_id) filter (where i.kind = 'video' and lp.completed_at is not null)::integer,
    coalesce(sum(
      case
        when lp.completed_at is not null then 1
        when coalesce(lp.duration_seconds, i.duration_seconds, 0) > 0
          then least(lp.position_seconds::real / coalesce(lp.duration_seconds, i.duration_seconds), 1)
        else 0
      end
    ) filter (where i.kind = 'video' and lp.lesson_id is not null), 0)::real,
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
