-- A time for each question, part two: starting, and what a student's list says.
--
-- Builds of the app from before 20261229000100_question_timer.sql read a test's questions all
-- at once, which a timed attempt does not allow: such a build would start the clock and show
-- no questions. So start_test and retake_test take one more argument, p_can_time_questions,
-- which newer builds send. Without it a timed test is not started (mcc:app_update_required),
-- and the older build shows its own message for an error it does not know; the student updates
-- the app and starts the test with the full time. An attempt already running is returned as
-- before, whatever the build.
--
-- my_tests says each test's time for each question, so the app can say it before the test
-- starts, and the time the student's own attempt started under. The columns come last, so
-- older builds read what they always did.

-- Starting -------------------------------------------------------------------------------------

-- As in 20261202000100_test_retakes.sql, with the check above before a new attempt starts.
drop function public.start_test(uuid);
create function public.start_test(p_test_id uuid, p_can_time_questions boolean default false)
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
  if v_test.question_seconds is not null and not coalesce(p_can_time_questions, false) then
    perform private.fail('app_update_required');
  end if;

  -- A test with a time for each question gets its deadline from them
  -- (private.copy_question_timer).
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

-- As in 20261202000100_test_retakes.sql, with the same check.
drop function public.retake_test(uuid);
create function public.retake_test(p_test_id uuid, p_can_time_questions boolean default false)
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
    return public.start_test(p_test_id, p_can_time_questions);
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
  if v_test.question_seconds is not null and not coalesce(p_can_time_questions, false) then
    perform private.fail('app_update_required');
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

revoke all on function public.start_test(uuid, boolean) from public, anon;
revoke all on function public.retake_test(uuid, boolean) from public, anon;
grant execute on function public.start_test(uuid, boolean) to authenticated;
grant execute on function public.retake_test(uuid, boolean) to authenticated;

-- A student's tests ----------------------------------------------------------------------------

-- As in 20261204000200_test_leaving_reading.sql, with two more columns: the test's time for
-- each question, and the time the student's newest attempt started under.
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
  attempt_leaves_allowed smallint,
  question_seconds integer,
  attempt_question_seconds integer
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
    a.leaves_allowed,
    t.question_seconds,
    a.question_seconds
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

revoke all on function public.my_tests() from public, anon;
grant execute on function public.my_tests() to authenticated;
