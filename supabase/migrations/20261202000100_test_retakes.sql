-- Retakes: a test can let students take it again, as often as they like, while it is open.
--
-- Staff switch it on per test (tests.allow_retake), on the test form, and can switch it off
-- again at any time. Every attempt is kept (test_attempts.attempt_number counts them per
-- student); the student's best attempt is the one that counts in results, rank and test series.
-- Retakes stop at the closing time: the correct answers are shown only after it, so nobody can
-- retake a test after seeing them. Late attempts (allow_late) stay one per student.
--
-- start_test keeps doing what it did (start the first attempt, or return the newest one), so
-- builds of the app that know nothing of retakes never make one by accident. A retake is asked
-- for explicitly, with retake_test.

alter table public.tests add column allow_retake boolean not null default false;

comment on column public.tests.allow_retake is
  'Students may take the test again while it is open; their best attempt counts.';

-- Attempts: 1, 2, 3… per student and test --------------------------------------------------

alter table public.test_attempts add column attempt_number integer not null default 1
  check (attempt_number >= 1);
alter table public.test_attempts drop constraint test_attempts_one_per_student;
alter table public.test_attempts
  add constraint test_attempts_number_unique unique (test_id, user_id, attempt_number);

comment on column public.test_attempts.attempt_number is
  '1 for the first attempt; retakes (tests.allow_retake) count up. Staff may delete attempts.';

-- One start or retake at a time for each student and test, so two taps make one attempt.
create or replace function private.lock_student_test(p_test_id uuid, p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtextextended(p_test_id::text || ':' || p_user_id::text, 0));
$$;

revoke all on function private.lock_student_test(uuid, uuid) from public;

-- Starting -------------------------------------------------------------------------------------

-- As in 20261201000200_mobile_required.sql, for attempts that are numbered: it returns the
-- newest attempt when there is one, and otherwise starts the first.
create or replace function public.start_test(p_test_id uuid)
returns public.test_attempts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_now timestamptz := now();
  v_test public.tests;
  v_attempt public.test_attempts;
  v_late boolean;
begin
  if v_user_id is null then
    perform private.fail('not_signed_in');
  end if;
  if not private.can_learn() then
    perform private.fail('mobile_required');
  end if;

  select * into v_test from public.tests where id = p_test_id;
  -- Staff may try a draft before publishing it.
  if not found or not (v_test.is_published or private.is_staff()) then
    perform private.fail('test_not_found');
  end if;

  perform private.lock_student_test(p_test_id, v_user_id);
  select * into v_attempt
  from public.test_attempts
  where test_id = p_test_id and user_id = v_user_id
  order by attempt_number desc
  limit 1;
  if found then
    return v_attempt;
  end if;

  if v_now < v_test.starts_at then
    perform private.fail('test_not_open');
  end if;
  v_late := v_now >= v_test.ends_at;
  if v_late and not v_test.allow_late then
    perform private.fail('test_closed');
  end if;
  if not exists (select 1 from public.test_questions where test_id = p_test_id) then
    perform private.fail('test_has_no_questions');
  end if;

  insert into public.test_attempts (test_id, user_id, started_at, deadline_at, is_late, attempt_number)
  values (
    p_test_id,
    v_user_id,
    v_now,
    case
      when v_late then v_now + make_interval(mins => v_test.duration_minutes)
      else least(v_now + make_interval(mins => v_test.duration_minutes), v_test.ends_at)
    end,
    v_late,
    1
  )
  returning * into v_attempt;
  return v_attempt;
end;
$$;

-- Takes the test again: a new attempt, while the test is open and allows retakes. An attempt
-- still running is returned instead (carry on with it); with no attempt yet, the first starts.
create or replace function public.retake_test(p_test_id uuid)
returns public.test_attempts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_now timestamptz := now();
  v_test public.tests;
  v_attempt public.test_attempts;
begin
  if v_user_id is null then
    perform private.fail('not_signed_in');
  end if;
  if not private.can_learn() then
    perform private.fail('mobile_required');
  end if;

  select * into v_test from public.tests where id = p_test_id;
  if not found or not (v_test.is_published or private.is_staff()) then
    perform private.fail('test_not_found');
  end if;
  if not v_test.allow_retake then
    perform private.fail('retake_not_allowed');
  end if;

  perform private.lock_student_test(p_test_id, v_user_id);
  select * into v_attempt
  from public.test_attempts
  where test_id = p_test_id and user_id = v_user_id
  order by attempt_number desc
  limit 1;
  if not found then
    return public.start_test(p_test_id);
  end if;
  if v_attempt.submitted_at is null and v_now <= v_attempt.deadline_at then
    return v_attempt;
  end if;

  if v_now < v_test.starts_at then
    perform private.fail('test_not_open');
  end if;
  if v_now >= v_test.ends_at then
    perform private.fail('retake_closed');
  end if;
  if not exists (select 1 from public.test_questions where test_id = p_test_id) then
    perform private.fail('test_has_no_questions');
  end if;

  insert into public.test_attempts (test_id, user_id, started_at, deadline_at, is_late, attempt_number)
  values (
    p_test_id,
    v_user_id,
    v_now,
    least(v_now + make_interval(mins => v_test.duration_minutes), v_test.ends_at),
    false,
    v_attempt.attempt_number + 1
  )
  returning * into v_attempt;
  return v_attempt;
end;
$$;

revoke all on function public.start_test(uuid) from public, anon;
revoke all on function public.retake_test(uuid) from public, anon;
grant execute on function public.start_test(uuid) to authenticated;
grant execute on function public.retake_test(uuid) to authenticated;

-- A student's tests --------------------------------------------------------------------------

-- The columns of before, then four more. attempt_* and score describe the newest attempt (the
-- one to carry on with, or whose result to show); best_score is the best finished one.
drop function public.my_tests();
create function public.my_tests()
returns table (
  id uuid,
  title text,
  description text,
  course_id uuid,
  course_title text,
  duration_minutes integer,
  starts_at timestamptz,
  ends_at timestamptz,
  allow_late boolean,
  show_review boolean,
  pass_percent integer,
  question_count integer,
  total_marks integer,
  attempt_id uuid,
  attempt_started_at timestamptz,
  attempt_deadline_at timestamptz,
  attempt_submitted_at timestamptz,
  attempt_is_late boolean,
  score integer,
  server_now timestamptz,
  allow_retake boolean,
  attempt_number integer,
  attempt_count integer,
  best_score integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    t.id,
    t.title,
    t.description,
    t.course_id,
    c.title,
    t.duration_minutes,
    t.starts_at,
    t.ends_at,
    t.allow_late,
    t.show_review,
    t.pass_percent,
    (select count(*)::integer from public.test_questions q where q.test_id = t.id),
    (select coalesce(sum(q.marks), 0)::integer from public.test_questions q where q.test_id = t.id),
    a.id,
    a.started_at,
    a.deadline_at,
    a.submitted_at,
    a.is_late,
    case
      when a.id is not null and (a.submitted_at is not null or now() > a.deadline_at)
        then (select m.score from private.attempt_marks(a.id) m)
    end,
    now(),
    t.allow_retake,
    a.attempt_number,
    coalesce(s.attempt_count, 0),
    s.best_score
  from public.tests t
  left join public.courses c on c.id = t.course_id
  left join lateral (
    select x.*
    from public.test_attempts x
    where x.test_id = t.id and x.user_id = auth.uid()
    order by x.attempt_number desc
    limit 1
  ) a on true
  left join lateral (
    select
      count(*)::integer as attempt_count,
      (max(m.score) filter (where x.submitted_at is not null or now() > x.deadline_at))::integer
        as best_score
    from public.test_attempts x
    cross join lateral private.attempt_marks(x.id) m
    where x.test_id = t.id and x.user_id = auth.uid()
  ) s on true
  where t.is_published and auth.uid() is not null
  order by t.starts_at desc;
$$;

-- The result of one attempt, with the columns of before and three more. The rank compares each
-- student's best attempt taken in time, once the window has ended.
drop function public.test_attempt_summary(uuid);
create function public.test_attempt_summary(p_attempt_id uuid)
returns table (
  attempt_id uuid,
  test_id uuid,
  user_id uuid,
  started_at timestamptz,
  deadline_at timestamptz,
  submitted_at timestamptz,
  is_finished boolean,
  is_late boolean,
  score integer,
  total_marks integer,
  correct_count integer,
  answered_count integer,
  question_count integer,
  time_taken_seconds integer,
  rank integer,
  rank_out_of integer,
  review_available boolean,
  server_now timestamptz,
  attempt_number integer,
  attempt_count integer,
  best_score integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with attempt as (
    select ta.*, (ta.submitted_at is not null or now() > ta.deadline_at) as finished
    from public.test_attempts ta
    where ta.id = p_attempt_id and (ta.user_id = auth.uid() or private.is_staff())
  ),
  test as (
    select tt.* from public.tests tt join attempt on attempt.test_id = tt.id
  ),
  paper as (
    select count(*)::integer as question_count, coalesce(sum(q.marks), 0)::integer as total_marks
    from public.test_questions q join attempt on attempt.test_id = q.test_id
  ),
  finished as (
    select
      o.user_id,
      om.score,
      least(coalesce(o.submitted_at, o.deadline_at), o.deadline_at) - o.started_at as took,
      o.is_late
    from public.test_attempts o
    join attempt on attempt.test_id = o.test_id
    cross join lateral private.attempt_marks(o.id) om
    where o.submitted_at is not null or now() > o.deadline_at
  ),
  best as (
    -- Each student's best attempt taken in time: highest score, then the faster one.
    select distinct on (f.user_id) f.user_id, f.score, f.took
    from finished f
    where not f.is_late
    order by f.user_id, f.score desc, f.took
  ),
  ranked as (
    select
      b.user_id,
      rank() over (order by b.score desc, b.took)::integer as place,
      (count(*) over ())::integer as out_of
    from best b
  ),
  mine as (
    select count(*)::integer as attempt_count from public.test_attempts x
    join attempt on x.test_id = attempt.test_id and x.user_id = attempt.user_id
  )
  select
    attempt.id,
    attempt.test_id,
    attempt.user_id,
    attempt.started_at,
    attempt.deadline_at,
    attempt.submitted_at,
    attempt.finished,
    attempt.is_late,
    case when attempt.finished then m.score end,
    paper.total_marks,
    case when attempt.finished then m.correct_count end,
    m.answered_count,
    paper.question_count,
    extract(epoch from (
      least(coalesce(attempt.submitted_at, now()), attempt.deadline_at) - attempt.started_at
    ))::integer,
    case when attempt.finished and not attempt.is_late and now() >= test.ends_at
      then (select r.place from ranked r where r.user_id = attempt.user_id) end,
    case when attempt.finished and not attempt.is_late and now() >= test.ends_at
      then (select r.out_of from ranked r where r.user_id = attempt.user_id) end,
    attempt.finished and (private.is_staff() or (test.show_review and now() >= test.ends_at)),
    now(),
    attempt.attempt_number,
    mine.attempt_count,
    (select max(f.score)::integer from finished f where f.user_id = attempt.user_id)
  from attempt
  cross join test
  cross join paper
  cross join mine
  cross join lateral private.attempt_marks(attempt.id) m;
$$;

revoke all on function public.my_tests() from public, anon;
revoke all on function public.test_attempt_summary(uuid) from public, anon;
grant execute on function public.my_tests() to authenticated;
grant execute on function public.test_attempt_summary(uuid) to authenticated;

-- Staff: results ----------------------------------------------------------------------------

-- One row per student: their best finished attempt (or the one they are taking, when none is
-- finished), best score first, and how many attempts they made.
drop function public.test_results(uuid);
create function public.test_results(p_test_id uuid)
returns table (
  attempt_id uuid,
  user_id uuid,
  full_name text,
  email text,
  phone text,
  started_at timestamptz,
  submitted_at timestamptz,
  deadline_at timestamptz,
  is_finished boolean,
  is_late boolean,
  score integer,
  correct_count integer,
  answered_count integer,
  time_taken_seconds integer,
  attempt_count integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with scored as (
    select
      a.*,
      (a.submitted_at is not null or now() > a.deadline_at) as finished,
      least(coalesce(a.submitted_at, now()), a.deadline_at) - a.started_at as took,
      m.score,
      m.correct_count,
      m.answered_count,
      (count(*) over (partition by a.user_id))::integer as attempts
    from public.test_attempts a
    cross join lateral private.attempt_marks(a.id) m
    where a.test_id = p_test_id and private.is_staff()
  ),
  best as (
    select distinct on (s.user_id) s.*
    from scored s
    order by s.user_id, s.finished desc, s.score desc, s.took, s.attempt_number
  )
  select
    b.id,
    b.user_id,
    p.full_name,
    p.email,
    p.phone,
    b.started_at,
    b.submitted_at,
    b.deadline_at,
    b.finished,
    b.is_late,
    b.score,
    b.correct_count,
    b.answered_count,
    extract(epoch from b.took)::integer,
    b.attempts
  from best b
  left join public.profiles p on p.id = b.user_id
  order by b.score desc, b.took, b.started_at;
$$;

revoke all on function public.test_results(uuid) from public, anon;
grant execute on function public.test_results(uuid) to authenticated;

-- "3 students took it" counts students, not attempts.
create or replace view public.test_usage
with (security_invoker = true) as
select
  t.id as test_id,
  (select count(*) from public.test_questions q where q.test_id = t.id)::integer as question_count,
  (select coalesce(sum(q.marks), 0) from public.test_questions q where q.test_id = t.id)::integer as total_marks,
  (select count(distinct a.user_id) from public.test_attempts a where a.test_id = t.id)::integer as attempt_count
from public.tests t;

-- A student's "Tests taken" counts tests, not attempts. As in 20261130000100_lesson_progress.sql.
create or replace view public.student_progress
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
  (select count(distinct ta.test_id) from public.test_attempts ta where ta.user_id = d.id) as tests_taken,
  greatest(
    max(lp.last_opened_at),
    (select max(ta.started_at) from public.test_attempts ta where ta.user_id = d.id)
  ) as last_active_at
from public.student_directory d
left join public.lesson_progress lp on lp.user_id = d.id
left join public.lessons l on l.id = lp.lesson_id
group by d.id, d.full_name, d.email, d.phone, d.city, d.interested_course_title, d.created_at;
