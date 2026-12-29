-- A time for each question: a test can give every question its own few seconds.
--
-- Staff choose it per test, on the test form (tests.question_seconds): null is the whole-test
-- clock of before; a number is the seconds each question gets (the owner asked for 30 seconds
-- or a minute, 29 December 2026). Then the questions come one at a time, in order. When a
-- question's time is up the next one comes by itself, and a student who is done early presses
-- Next. Nobody goes back to a question, or reads the next one before it comes.
--
-- The database keeps the time, as it does for the whole test (docs/architecture/tests.md):
--
--   * An attempt copies the rule and the test's questions, in order, when it starts
--     (test_attempts.question_seconds, question_ids), so a change to the test afterwards never
--     changes a test someone is already taking. Its deadline is the questions' time added up,
--     or the closing time if that comes first.
--   * Where the student is: question_index is the question they were on when it started
--     (question_started_at). From there each question lasts question_seconds, so the question
--     a student is on now is worked out from the clock (private.question_position): a student
--     whose phone lost its signal is moved on all the same. next_test_question moves on early.
--   * Answers are kept only for the question on screen, and for the one before it for a few
--     seconds after its time ran out (a slow connection on the last tap). An answer for any
--     other question is dropped, so the app's Submit, which sends every answer again, changes
--     nothing it should not.
--   * Students cannot read a test's questions while a timed attempt runs: each question comes
--     from current_test_question when its turn comes. Once the attempt is over they read them
--     as before.
--
-- The length of a timed test is the questions' time, so tests.duration_minutes follows it
-- (rounded up to a minute): every screen that shows a test's minutes stays right without a
-- change. Starting a timed test from an older build of the app is refused
-- (20261229000200_question_timer_starting.sql): that build would read no questions.

alter table public.tests add column question_seconds integer
  constraint tests_question_seconds_check check (question_seconds between 10 and 600);

comment on column public.tests.question_seconds is
  'Seconds each question gets, one question at a time; null for one clock for the whole test.';

alter table public.test_attempts
  add column question_seconds integer
    constraint test_attempts_question_seconds_check check (question_seconds between 10 and 600),
  add column question_ids uuid[] not null default '{}',
  add column question_index integer not null default 0
    constraint test_attempts_question_index_check check (question_index >= 0),
  add column question_started_at timestamptz,
  add constraint test_attempts_question_timer_complete check (
    question_seconds is null
    or (question_started_at is not null and cardinality(question_ids) > 0)
  );

comment on column public.test_attempts.question_seconds is
  'The test''s time for each question when this attempt started; null for a whole-test clock.';
comment on column public.test_attempts.question_ids is
  'A timed attempt''s questions, in the order they come, as they were when it started.';
comment on column public.test_attempts.question_index is
  'The question (0-based, in question_ids) the student was on at question_started_at.';
comment on column public.test_attempts.question_started_at is
  'When that question started. Each question after it starts question_seconds after the last.';

-- How long a timed test lasts --------------------------------------------------------------------

-- The minutes a test with a time for each question lasts: all its questions' time, rounded up.
create function private.question_timer_minutes(p_test_id uuid, p_seconds integer)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select least(300, greatest(1, ceil(
    (select count(*) from public.test_questions q where q.test_id = p_test_id) * p_seconds / 60.0
  )::integer));
$$;

revoke all on function private.question_timer_minutes(uuid, integer) from public;

create function private.time_test_by_questions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.question_seconds is not null then
    new.duration_minutes := private.question_timer_minutes(new.id, new.question_seconds);
  end if;
  return new;
end;
$$;

-- A question added or taken away makes a timed test longer or shorter.
create function private.retime_test_for_question()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_test_id uuid := coalesce(new.test_id, old.test_id);
begin
  update public.tests t
  set duration_minutes = private.question_timer_minutes(t.id, t.question_seconds)
  where t.id = v_test_id
    and t.question_seconds is not null
    and t.duration_minutes <> private.question_timer_minutes(t.id, t.question_seconds);
  return null;
end;
$$;

revoke all on function private.time_test_by_questions() from public;
revoke all on function private.retime_test_for_question() from public;

create trigger tests_time_by_questions before insert or update on public.tests
  for each row execute function private.time_test_by_questions();
create trigger test_questions_retime_test after insert or delete on public.test_questions
  for each row execute function private.retime_test_for_question();

-- Starting a timed attempt -------------------------------------------------------------------------

-- Every attempt takes its test's time for each question when it starts, whichever function
-- creates it (start_test, retake_test), and with it the questions in their order. Its deadline
-- is then the questions' time added up, or the closing time if that comes first (a late
-- attempt has no closing time).
create function private.copy_question_timer()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_test public.tests;
  v_end timestamptz;
begin
  select * into v_test from public.tests t where t.id = new.test_id;
  new.question_seconds := v_test.question_seconds;
  if v_test.question_seconds is null then
    return new;
  end if;

  new.question_ids := array(
    select q.id from public.test_questions q where q.test_id = new.test_id order by q.position
  );
  new.question_index := 0;
  new.question_started_at := new.started_at;
  v_end := new.started_at
    + make_interval(secs => v_test.question_seconds * cardinality(new.question_ids));
  new.deadline_at := case when new.is_late then v_end else least(v_end, v_test.ends_at) end;
  return new;
end;
$$;

revoke all on function private.copy_question_timer() from public;

create trigger test_attempts_copy_question_timer before insert on public.test_attempts
  for each row execute function private.copy_question_timer();

-- Where a timed attempt stands -------------------------------------------------------------------

-- How long after a question's time runs out an answer to it still counts.
create function private.question_answer_grace()
returns interval
language sql
immutable
set search_path = ''
as $$ select interval '10 seconds' $$;

revoke all on function private.question_answer_grace() from public;

-- The question a timed attempt is on at p_at: its place (0-based), when it started and when its
-- time runs out. Each question after question_index starts question_seconds after the one
-- before. question_index is question_count once the attempt is over: submitted, or out of time.
--
-- late_index is the question whose time last ran out on the clock, while an answer to it still
-- counts (until late_until): the tap made in its last moment, on a slow connection. A question
-- ended by Next or Submit has none: its answer went with the press.
create function private.question_position(p_attempt public.test_attempts, p_at timestamptz)
returns table (
  question_index integer,
  question_count integer,
  started_at timestamptz,
  ends_at timestamptz,
  late_index integer,
  late_until timestamptz
)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_n integer := cardinality(p_attempt.question_ids);
  v_seconds integer := p_attempt.question_seconds;
  v_from timestamptz := p_attempt.question_started_at;
  v_steps integer;
  v_last integer;
begin
  question_count := v_n;

  if p_attempt.submitted_at is not null and p_attempt.submitted_at <= p_at then
    question_index := v_n;
    return next;
    return;
  end if;

  if p_at >= p_attempt.deadline_at then
    -- Out of time: the question on screen when the time ran out keeps its last moment.
    question_index := v_n;
    v_last := p_attempt.question_index + greatest(0,
      ceil(extract(epoch from (p_attempt.deadline_at - v_from)) / v_seconds)::integer - 1);
    late_index := least(v_last, v_n - 1);
    late_until := p_attempt.deadline_at + private.question_answer_grace();
    return next;
    return;
  end if;

  -- Whole questions whose time has run out since question_index started. The deadline is never
  -- later than the last question's end, so this stays inside the paper.
  v_steps := greatest(0, floor(extract(epoch from (p_at - v_from)) / v_seconds)::integer);
  question_index := least(p_attempt.question_index + v_steps, v_n - 1);
  started_at := v_from + make_interval(secs => v_seconds * v_steps);
  ends_at := least(p_attempt.deadline_at, started_at + make_interval(secs => v_seconds));
  if v_steps > 0 then
    late_index := question_index - 1;
    late_until := started_at + private.question_answer_grace();
  end if;
  return next;
end;
$$;

revoke all on function private.question_position(public.test_attempts, timestamptz) from public;

-- Of the answers given as { "<question id>": … }, the ones a timed attempt takes now: the
-- question on screen, and the one whose time has just run out. The rest are dropped.
create function private.timed_answers(p_attempt public.test_attempts, p_answers jsonb)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with here as (select * from private.question_position(p_attempt, now()))
  select coalesce(jsonb_object_agg(a.key, a.value), '{}'::jsonb)
  from here, jsonb_each(p_answers) a
  where (
      here.question_index < here.question_count
      and a.key = p_attempt.question_ids[here.question_index + 1]::text
    )
    or (
      here.late_index is not null
      and now() <= here.late_until
      and a.key = p_attempt.question_ids[here.late_index + 1]::text
    );
$$;

revoke all on function private.timed_answers(public.test_attempts, jsonb) from public;

-- As in 20261128000100_tests.sql, for timed attempts too: their answers are first narrowed to
-- the ones the clock still takes. Every caller (save_test_answers, submit_test,
-- leave_test_attempt, next_test_question) holds the attempt's row locked.
create or replace function private.apply_test_answers(
  p_attempt_id uuid,
  p_test_id uuid,
  p_answers jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt public.test_attempts;
begin
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then
    return;
  end if;

  select * into v_attempt from public.test_attempts where id = p_attempt_id;
  if v_attempt.question_seconds is not null then
    p_answers := private.timed_answers(v_attempt, p_answers);
  end if;

  if exists (
    select 1
    from jsonb_each(p_answers) a
    left join public.test_questions q on q.id::text = a.key and q.test_id = p_test_id
    where q.id is null
       -- CASE fixes the order of evaluation: the cast runs only for JSON numbers.
       or not (
         case jsonb_typeof(a.value)
           when 'null' then true
           when 'number' then
             (a.value #>> '{}')::numeric = trunc((a.value #>> '{}')::numeric)
             and (a.value #>> '{}')::numeric >= 0
             and (a.value #>> '{}')::numeric < cardinality(q.options)
           else false
         end
       )
  ) then
    perform private.fail('invalid_answer');
  end if;

  delete from public.test_answers ta
  using jsonb_each(p_answers) a
  where ta.attempt_id = p_attempt_id
    and ta.question_id::text = a.key
    and jsonb_typeof(a.value) = 'null';

  insert into public.test_answers (attempt_id, question_id, selected_option)
  select p_attempt_id, a.key::uuid, (a.value #>> '{}')::integer
  from jsonb_each(p_answers) a
  where jsonb_typeof(a.value) = 'number'
  on conflict (attempt_id, question_id) do update
    set selected_option = excluded.selected_option, answered_at = now();
end;
$$;

-- As in 20261128000100_tests.sql, except while a timed attempt runs: then the questions come
-- one at a time, through current_test_question, and none can be read ahead.
create or replace function private.has_attempt(p_test_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
      select 1 from public.test_attempts where test_id = p_test_id and user_id = auth.uid()
    )
    and not exists (
      select 1
      from public.test_attempts a
      where a.test_id = p_test_id
        and a.user_id = auth.uid()
        and a.question_seconds is not null
        and a.submitted_at is null
        and now() < a.deadline_at
    );
$$;

-- Taking a timed test ----------------------------------------------------------------------------

-- The question a student is on, with its time, and what they have chosen for it. question_id
-- and the rest are null when the attempt is over (question_index is then question_count).
-- No row for someone else's attempt, or one without a time for each question.
create function public.current_test_question(p_attempt_id uuid)
returns table (
  attempt_id uuid,
  question_index integer,
  question_count integer,
  question_started_at timestamptz,
  question_ends_at timestamptz,
  question_id uuid,
  prompt text,
  options text[],
  marks integer,
  selected_option integer,
  deadline_at timestamptz,
  submitted_at timestamptz,
  server_now timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    a.id,
    p.question_index,
    p.question_count,
    p.started_at,
    p.ends_at,
    q.id,
    q.prompt,
    q.options,
    q.marks,
    ans.selected_option,
    a.deadline_at,
    a.submitted_at,
    now()
  from public.test_attempts a
  cross join lateral private.question_position(a, now()) p
  left join public.test_questions q
    on p.question_index < p.question_count and q.id = a.question_ids[p.question_index + 1]
  left join public.test_answers ans on ans.attempt_id = a.id and ans.question_id = q.id
  where a.id = p_attempt_id
    and a.user_id = auth.uid()
    and a.question_seconds is not null;
$$;

-- The student is done with question p_from_index (0-based) before its time ran out: keep the
-- answer that comes with it, and start the next question now. On the last question this is
-- Submit. A press that arrives after the question has moved on (its time ran out first, or the
-- same press is sent twice) changes nothing but the answer the clock still takes. Returns the
-- question that is on now, as current_test_question does.
create function public.next_test_question(
  p_attempt_id uuid,
  p_from_index integer,
  p_answers jsonb default null
)
returns table (
  attempt_id uuid,
  question_index integer,
  question_count integer,
  question_started_at timestamptz,
  question_ends_at timestamptz,
  question_id uuid,
  prompt text,
  options text[],
  marks integer,
  selected_option integer,
  deadline_at timestamptz,
  submitted_at timestamptz,
  server_now timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt public.test_attempts;
  v_place record;
  v_left integer;
begin
  select * into v_attempt
  from public.test_attempts a where a.id = p_attempt_id and a.user_id = auth.uid()
  for update;
  if not found or v_attempt.question_seconds is null then
    perform private.fail('attempt_not_found');
  end if;

  if v_attempt.submitted_at is null and now() <= v_attempt.deadline_at + interval '60 seconds' then
    perform private.apply_test_answers(v_attempt.id, v_attempt.test_id, p_answers);
  end if;

  select * into v_place from private.question_position(v_attempt, now());
  if v_place.question_index = p_from_index and v_place.question_index < v_place.question_count then
    v_left := v_place.question_count - v_place.question_index - 1;
    if v_left = 0 then
      update public.test_attempts a
      set submitted_at = now()
      where a.id = v_attempt.id;
    else
      -- The deadline only ever comes sooner: it was the closing time already if that is earlier.
      update public.test_attempts a
      set
        question_index = v_place.question_index + 1,
        question_started_at = now(),
        deadline_at = least(
          a.deadline_at,
          now() + make_interval(secs => a.question_seconds * v_left)
        )
      where a.id = v_attempt.id;
    end if;
  end if;

  return query select * from public.current_test_question(p_attempt_id);
end;
$$;

revoke all on function public.current_test_question(uuid) from public, anon;
revoke all on function public.next_test_question(uuid, integer, jsonb) from public, anon;
grant execute on function public.current_test_question(uuid) to authenticated;
grant execute on function public.next_test_question(uuid, integer, jsonb) to authenticated;
