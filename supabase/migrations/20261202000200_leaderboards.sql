-- Leaderboards for every test and every test series, for signed-in students (the owner chose,
-- 2 December 2026: full names, live while a test is open, top 10 plus the caller's own place).
--
-- A test's leaderboard ranks each student's best finished attempt taken in time: highest score
-- first, the faster one first on a tie (the same order as the rank on a result). Late attempts
-- and staff are left out. A series' leaderboard adds up each student's best scores in its
-- published tests: highest total first, then more tests done, then less time.
--
-- Only names and numbers leave the database: never a user id, an email or a mobile number, and
-- never an answer. A visitor who has not signed in gets nothing; nor does a student who has not
-- given their mobile number (private.can_learn).

create or replace function public.test_leaderboard(p_test_id uuid)
returns table (
  place integer,
  full_name text,
  score integer,
  time_taken_seconds integer,
  is_me boolean,
  ranked_count integer,
  total_marks integer,
  is_final boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with test as (
    select t.id, t.ends_at
    from public.tests t
    where t.id = p_test_id and (t.is_published or private.is_staff()) and private.can_learn()
  ),
  finished as (
    select
      a.user_id,
      m.score,
      least(coalesce(a.submitted_at, a.deadline_at), a.deadline_at) - a.started_at as took
    from public.test_attempts a
    join test on test.id = a.test_id
    cross join lateral private.attempt_marks(a.id) m
    where (a.submitted_at is not null or now() > a.deadline_at)
      and not a.is_late
      and not exists (select 1 from public.staff s where s.user_id = a.user_id)
  ),
  best as (
    select distinct on (f.user_id) f.user_id, f.score, f.took
    from finished f
    order by f.user_id, f.score desc, f.took
  ),
  ranked as (
    select
      b.*,
      (rank() over (order by b.score desc, b.took))::integer as place,
      row_number() over (order by b.score desc, b.took, b.user_id) as n,
      (count(*) over ())::integer as ranked_count
    from best b
  )
  select
    r.place,
    coalesce(nullif(trim(p.full_name), ''), 'A student'),
    r.score,
    extract(epoch from r.took)::integer,
    r.user_id = auth.uid(),
    r.ranked_count,
    (select coalesce(sum(q.marks), 0)::integer from public.test_questions q where q.test_id = p_test_id),
    now() >= (select test.ends_at from test)
  from ranked r
  left join public.profiles p on p.id = r.user_id
  where r.n <= 10 or r.user_id = auth.uid()
  order by r.n;
$$;

create or replace function public.series_leaderboard(p_series_id uuid)
returns table (
  place integer,
  full_name text,
  score integer,
  tests_done integer,
  time_taken_seconds integer,
  is_me boolean,
  ranked_count integer,
  total_marks integer,
  test_count integer,
  is_final boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with series as (
    select s.id
    from public.test_series s
    where s.id = p_series_id and (s.is_published or private.is_staff()) and private.can_learn()
  ),
  tests as (
    select t.id, t.ends_at
    from public.test_series_items i
    join series on series.id = i.series_id
    join public.tests t on t.id = i.test_id
    where t.is_published
  ),
  finished as (
    select
      a.user_id,
      a.test_id,
      m.score,
      least(coalesce(a.submitted_at, a.deadline_at), a.deadline_at) - a.started_at as took
    from public.test_attempts a
    join tests on tests.id = a.test_id
    cross join lateral private.attempt_marks(a.id) m
    where (a.submitted_at is not null or now() > a.deadline_at)
      and not a.is_late
      and not exists (select 1 from public.staff s where s.user_id = a.user_id)
  ),
  best as (
    select distinct on (f.user_id, f.test_id) f.user_id, f.test_id, f.score, f.took
    from finished f
    order by f.user_id, f.test_id, f.score desc, f.took
  ),
  totals as (
    select b.user_id, sum(b.score)::integer as score, count(*)::integer as tests_done, sum(b.took) as took
    from best b
    group by b.user_id
  ),
  ranked as (
    select
      t.*,
      (rank() over (order by t.score desc, t.tests_done desc, t.took))::integer as place,
      row_number() over (order by t.score desc, t.tests_done desc, t.took, t.user_id) as n,
      (count(*) over ())::integer as ranked_count
    from totals t
  )
  select
    r.place,
    coalesce(nullif(trim(p.full_name), ''), 'A student'),
    r.score,
    r.tests_done,
    extract(epoch from r.took)::integer,
    r.user_id = auth.uid(),
    r.ranked_count,
    (select coalesce(sum(q.marks), 0)::integer from public.test_questions q join tests on tests.id = q.test_id),
    (select count(*)::integer from tests),
    now() >= (select max(tests.ends_at) from tests)
  from ranked r
  left join public.profiles p on p.id = r.user_id
  where r.n <= 10 or r.user_id = auth.uid()
  order by r.n;
$$;

revoke all on function public.test_leaderboard(uuid) from public, anon;
revoke all on function public.series_leaderboard(uuid) from public, anon;
grant execute on function public.test_leaderboard(uuid) to authenticated;
grant execute on function public.series_leaderboard(uuid) to authenticated;
