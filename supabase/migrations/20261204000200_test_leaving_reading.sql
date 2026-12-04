-- Leaving a test, part two: what students and staff read about it.
--
-- my_tests says which rule a test has, so the app can state it before the test starts, and
-- which rule the student's own attempt started under. test_attempt_summary and test_results
-- say how an attempt went: how often the student left, for how long, whether that ended the
-- test, and whether the attempt was watched at all (an app that does not report leaving never
-- starts a visit). Each function keeps the columns it had and gains new ones at the end, so
-- builds of the app from before this read what they always did.

-- A student's tests ----------------------------------------------------------------------------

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
  best_score integer,
  leaves_allowed smallint,
  attempt_leaves_allowed smallint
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
    s.best_score,
    t.leaves_allowed,
    a.leaves_allowed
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

-- The result of one attempt, for its owner or for staff, with five more columns: the rule the
-- attempt was taken under, how it was kept, and whether the attempt was watched.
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
  best_score integer,
  leaves_allowed smallint,
  leave_count integer,
  away_seconds integer,
  ended_for_leaving boolean,
  watched boolean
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
    (select max(f.score)::integer from finished f where f.user_id = attempt.user_id),
    attempt.leaves_allowed,
    attempt.leave_count,
    private.time_away(
      attempt.away_seconds, attempt.away_since, attempt.submitted_at, attempt.deadline_at,
      attempt.ended_for_leaving),
    attempt.ended_for_leaving,
    attempt.visit_id is not null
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

-- One row per student, as before: their best finished attempt (or the one they are taking).
-- The new columns describe that attempt; attempts_with_leaves counts every attempt of theirs in
-- which they left, so a student whose best attempt was clean is still shown to have left in
-- another one.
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
  attempt_count integer,
  leaves_allowed smallint,
  leave_count integer,
  away_seconds integer,
  ended_for_leaving boolean,
  watched boolean,
  attempts_with_leaves integer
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
      (count(*) over (partition by a.user_id))::integer as attempts,
      (count(*) filter (where a.leave_count > 0) over (partition by a.user_id))::integer
        as with_leaves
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
    b.attempts,
    b.leaves_allowed,
    b.leave_count,
    private.time_away(
      b.away_seconds, b.away_since, b.submitted_at, b.deadline_at, b.ended_for_leaving),
    b.ended_for_leaving,
    b.visit_id is not null,
    b.with_leaves
  from best b
  left join public.profiles p on p.id = b.user_id
  order by b.score desc, b.took, b.started_at;
$$;

revoke all on function public.test_results(uuid) from public, anon;
grant execute on function public.test_results(uuid) to authenticated;
