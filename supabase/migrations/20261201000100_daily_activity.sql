-- Day-by-day activity, for the admin Students pages and the closed-testing tracker.
--
-- Two small tables, one row per student per Indian day (Asia/Kolkata):
--   lesson_activity_days  each video or PDF opened that day, and how many seconds of the video
--                         were actually played (skipping ahead does not count);
--   app_open_days         the days a student opened the app or the website, and how often.
-- Both are written only by functions (record_lesson_progress, record_app_open). Students read
-- their own rows; staff read everyone's. Deleting an account deletes its rows.

create function private.india_today()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Asia/Kolkata')::date;
$$;

create table public.lesson_activity_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  course_id uuid references public.courses (id) on delete set null,
  seconds_watched integer not null default 0 check (seconds_watched >= 0),
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  primary key (user_id, day, lesson_id)
);

create index lesson_activity_days_day_idx on public.lesson_activity_days (day);

create table public.app_open_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  opens integer not null default 1 check (opens > 0),
  on_android boolean not null default false,
  on_web boolean not null default false,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  primary key (user_id, day)
);

create index app_open_days_day_idx on public.app_open_days (day);

alter table public.lesson_activity_days enable row level security;
alter table public.app_open_days enable row level security;

revoke all on public.lesson_activity_days, public.app_open_days from anon, authenticated;
grant select on public.lesson_activity_days, public.app_open_days to authenticated;
grant all on public.lesson_activity_days, public.app_open_days to service_role;

create policy "lesson_activity_days: own, all for staff"
  on public.lesson_activity_days for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));

create policy "app_open_days: own, all for staff"
  on public.app_open_days for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));

-- Recording a lesson now also adds to today's line. The seconds played are how far the video
-- moved since the last save, counted only when that is no more than the time that passed (plus
-- a little, for 2x speed): a jump ahead is a skip, not watching.
create or replace function public.record_lesson_progress(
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
  v_before public.lesson_progress;
  v_played integer := 0;
  v_elapsed numeric;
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

  select * into v_before from public.lesson_progress
  where user_id = v_user and lesson_id = p_lesson_id;
  if found and v_kind = 'video' then
    v_elapsed := extract(epoch from now() - v_before.last_opened_at);
    if v_position > v_before.position_seconds
       and v_position - v_before.position_seconds <= least(v_elapsed * 2 + 10, 300) then
      v_played := v_position - v_before.position_seconds;
    end if;
  end if;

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

  insert into public.lesson_activity_days as a
    (user_id, day, lesson_id, course_id, seconds_watched)
  values (v_user, private.india_today(), p_lesson_id, p_course_id, v_played)
  on conflict (user_id, day, lesson_id) do update set
    course_id = coalesce(excluded.course_id, a.course_id),
    seconds_watched = a.seconds_watched + excluded.seconds_watched,
    last_at = now();
end;
$$;

-- The app says it was opened (at start, and when it comes back to the front); the website
-- says so when a signed-in page loads. One line per day, counting the opens.
create function public.record_app_open(p_platform text default 'android')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_web boolean := p_platform = 'web';
begin
  if v_user is null then
    perform private.fail('not_signed_in');
  end if;
  insert into public.app_open_days as o (user_id, day, on_android, on_web)
  values (v_user, private.india_today(), not v_web, v_web)
  on conflict (user_id, day) do update set
    opens = o.opens + 1,
    on_android = o.on_android or excluded.on_android,
    on_web = o.on_web or excluded.on_web,
    last_at = now();
end;
$$;

revoke all on function public.record_app_open(text) from public, anon;
grant execute on function public.record_app_open(text) to authenticated;

-- One line per student per day with anything in it: app opens, seconds watched, videos and
-- PDFs opened, tests started. Runs as the caller: staff see everyone, a student only themselves.
create view public.student_daily_activity
with (security_invoker = true) as
with lessons_by_day as (
  select a.user_id, a.day,
         sum(a.seconds_watched)::integer as seconds_watched,
         (count(*) filter (where l.kind = 'video'))::integer as videos,
         (count(*) filter (where l.kind = 'pdf'))::integer as pdfs
  from public.lesson_activity_days a
  join public.lessons l on l.id = a.lesson_id
  group by a.user_id, a.day
), tests_by_day as (
  select ta.user_id, (ta.started_at at time zone 'Asia/Kolkata')::date as day,
         count(*)::integer as tests
  from public.test_attempts ta
  group by ta.user_id, (ta.started_at at time zone 'Asia/Kolkata')::date
), days as (
  select user_id, day from lessons_by_day
  union
  select user_id, day from public.app_open_days
  union
  select user_id, day from tests_by_day
)
select
  d.user_id,
  d.day,
  coalesce(o.opens, 0) as app_opens,
  coalesce(o.on_android, false) as on_android,
  coalesce(o.on_web, false) as on_web,
  coalesce(l.seconds_watched, 0) as seconds_watched,
  coalesce(l.videos, 0) as videos,
  coalesce(l.pdfs, 0) as pdfs,
  coalesce(t.tests, 0) as tests
from days d
left join public.app_open_days o on o.user_id = d.user_id and o.day = d.day
left join lessons_by_day l on l.user_id = d.user_id and l.day = d.day
left join tests_by_day t on t.user_id = d.user_id and t.day = d.day
where not exists (select 1 from public.staff s where s.user_id = d.user_id);

revoke all on public.student_daily_activity from anon, authenticated;
grant select on public.student_daily_activity to authenticated;

-- What happened before today, as far as it can be told: each lesson on the day it was first
-- opened and the day it was last opened (with how far the video got as its watched time, the
-- best guess there is), and the days each student signed up and last signed in.
insert into public.lesson_activity_days (user_id, day, lesson_id, course_id, seconds_watched,
                                         first_at, last_at)
select lp.user_id, (lp.first_opened_at at time zone 'Asia/Kolkata')::date, lp.lesson_id,
       lp.course_id,
       case when (lp.first_opened_at at time zone 'Asia/Kolkata')::date
                 = (lp.last_opened_at at time zone 'Asia/Kolkata')::date
            then lp.position_seconds else 0 end,
       lp.first_opened_at, lp.first_opened_at
from public.lesson_progress lp
on conflict do nothing;

insert into public.lesson_activity_days (user_id, day, lesson_id, course_id, seconds_watched,
                                         first_at, last_at)
select lp.user_id, (lp.last_opened_at at time zone 'Asia/Kolkata')::date, lp.lesson_id,
       lp.course_id, lp.position_seconds, lp.last_opened_at, lp.last_opened_at
from public.lesson_progress lp
on conflict do nothing;

insert into public.app_open_days (user_id, day, first_at, last_at)
select u.id, (u.created_at at time zone 'Asia/Kolkata')::date, u.created_at, u.created_at
from auth.users u
on conflict do nothing;

-- Supabase's auth.users has last_sign_in_at; the bare Postgres the tests run on does not.
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'auth' and table_name = 'users'
               and column_name = 'last_sign_in_at') then
    execute $sql$
      insert into public.app_open_days (user_id, day, first_at, last_at)
      select u.id, (u.last_sign_in_at at time zone 'Asia/Kolkata')::date, u.last_sign_in_at,
             u.last_sign_in_at
      from auth.users u
      where u.last_sign_in_at is not null
      on conflict do nothing
    $sql$;
  end if;
end;
$$;
