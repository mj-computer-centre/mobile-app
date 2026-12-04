-- Leaving a test: a test can be submitted when the student leaves it.
--
-- Staff choose per test, on the test form (tests.leaves_allowed): leaving is not watched (null),
-- the student gets one warning and the test is submitted the second time they leave (1), or it
-- is submitted the first time (0). The rule an attempt started under stays with it
-- (test_attempts.leaves_allowed): changing the test afterwards never changes the rules of a
-- test someone is already taking.
--
-- Only the app can see a student switch to another app or tab, so it reports each time they
-- leave and come back. The database counts, and decides when that ends the test, as it does
-- for the clock and the score (docs/architecture/tests.md).
--
-- Each unbroken stay in the test is a "visit", with an id the app makes up. The database
-- remembers every visit it has seen, so any report can be sent twice, or arrive long after
-- newer ones, and change nothing. The ids also show a leave nobody reported: a student who
-- comes in on a new visit while the last one was never closed (the app was shut, the page
-- reloaded, the test opened on a second phone) left without saying so.
--
-- A report can wait a long time for a connection, so each one says how long ago it happened.
-- What counts is whether the test was running then, not when the report arrives: a string of
-- leaves and returns delivered after the deadline is counted as it would have been in time,
-- and nothing that happened after the test was over is counted at all.
--
-- Builds of the app from before this know nothing of visits. Their attempts are allowed, never
-- get a visit (visit_id stays null), and staff see them as "not watched".

alter table public.tests add column leaves_allowed smallint
  check (leaves_allowed between 0 and 1);

comment on column public.tests.leaves_allowed is
  'How many times a student may leave the test before it is submitted: 1 (one warning) or 0 (submitted the first time). Null: leaving is not watched.';

alter table public.test_attempts
  add column leaves_allowed smallint check (leaves_allowed between 0 and 1),
  add column leave_count integer not null default 0 check (leave_count >= 0),
  add column away_since timestamptz,
  add column away_seconds integer not null default 0 check (away_seconds >= 0),
  add column visit_id uuid,
  add column visit_ids uuid[] not null default '{}',
  add column ended_for_leaving boolean not null default false,
  add constraint test_attempts_ended_for_leaving_is_submitted
    check (not ended_for_leaving or submitted_at is not null);

comment on column public.test_attempts.leaves_allowed is
  'The test''s leaving rule when this attempt started (tests.leaves_allowed). Null: not watched.';
comment on column public.test_attempts.leave_count is
  'How many times the student left the test during this attempt.';
comment on column public.test_attempts.away_since is
  'When the student left, after a leave the app reported; null once they are back in the test.';
comment on column public.test_attempts.away_seconds is
  'Seconds spent away in the leaves they came back from.';
comment on column public.test_attempts.visit_id is
  'The visit (one unbroken stay in the test) the student is on, or was on when they left. Null: taken in an app that does not report leaving.';
comment on column public.test_attempts.visit_ids is
  'Every visit the database has seen for this attempt, so a report that arrives again is known.';
comment on column public.test_attempts.ended_for_leaving is
  'The student left more often than the attempt''s rule allows, which ended it.';

-- Every attempt takes the rule of its test when it starts, whichever function creates it.
create or replace function private.copy_leaving_rule()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.leaves_allowed := (select t.leaves_allowed from public.tests t where t.id = new.test_id);
  return new;
end;
$$;

revoke all on function private.copy_leaving_rule() from public;

create trigger test_attempts_copy_leaving_rule before insert on public.test_attempts
  for each row execute function private.copy_leaving_rule();

-- Counts one leave on a watched attempt, and ends the attempt when that is one more than its
-- rule allows: a running attempt is submitted; one that is over already is only marked.
-- p_left_at is when the student left, for a leave the app reported (they are away from then
-- on); null when they are back already, from a leave nobody reported.
create or replace function private.count_test_leave(p_attempt_id uuid, p_left_at timestamptz)
returns public.test_attempts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt public.test_attempts;
begin
  update public.test_attempts a
  set
    leave_count = a.leave_count + 1,
    ended_for_leaving = a.ended_for_leaving or a.leave_count + 1 > a.leaves_allowed,
    submitted_at = coalesce(
      a.submitted_at,
      case when a.leave_count + 1 > a.leaves_allowed then least(now(), a.deadline_at) end
    ),
    away_since = p_left_at
  where a.id = p_attempt_id
  returning * into v_attempt;
  return v_attempt;
end;
$$;

revoke all on function private.count_test_leave(uuid, timestamptz) from public;

-- The student is in the test: they opened it, or came back to it. The app calls this with a new
-- visit id each time. p_seconds_ago is how long ago that was, for a report that waited for a
-- connection; p_away_seconds is how long the app saw them away. Returns the attempt, which
-- says whether the test goes on.
create or replace function public.enter_test_attempt(
  p_attempt_id uuid,
  p_visit uuid,
  p_away_seconds integer default null,
  p_seconds_ago integer default 0
)
returns public.test_attempts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt public.test_attempts;
  v_at timestamptz;
  v_away integer := 0;
begin
  select * into v_attempt
  from public.test_attempts where id = p_attempt_id and user_id = auth.uid()
  for update;
  if not found then
    perform private.fail('attempt_not_found');
  end if;

  -- Nothing to do: leaving is not watched for this attempt, or this visit has been seen before
  -- (the same report arriving again, however late).
  if v_attempt.leaves_allowed is null
     or p_visit is null
     or p_visit = any(v_attempt.visit_ids) then
    return v_attempt;
  end if;

  -- Nothing to do either if the test was over when the visit began: submitted, or out of time.
  v_at := greatest(
    v_attempt.started_at,
    now() - make_interval(secs => greatest(0, coalesce(p_seconds_ago, 0)))
  );
  if v_at >= least(coalesce(v_attempt.submitted_at, 'infinity'), v_attempt.deadline_at) then
    return v_attempt;
  end if;

  if v_attempt.away_since is not null then
    -- Back from a leave that was counted when it was reported. The app's own measure is used
    -- when it is shorter.
    v_away := least(
      coalesce(p_away_seconds, 2147483647),
      extract(epoch from (v_at - v_attempt.away_since))::integer
    );
  elsif v_attempt.visit_id is not null then
    -- A new visit while the last one was never closed: a leave nobody reported.
    v_attempt := private.count_test_leave(v_attempt.id, null);
    v_away := coalesce(p_away_seconds, 0);
  end if;

  -- Time away never adds up to more than the attempt had lasted.
  update public.test_attempts
  set
    visit_id = p_visit,
    visit_ids = visit_ids || p_visit,
    away_since = null,
    away_seconds = least(
      away_seconds + greatest(0, v_away),
      extract(epoch from (v_at - started_at))::integer
    )
  where id = v_attempt.id
  returning * into v_attempt;
  return v_attempt;
end;
$$;

-- The student left the test: the app went to the background, the tab was hidden, or the test's
-- page was closed. p_seconds_ago is how long ago, for a report that waited for a connection.
-- p_answers is what they had chosen, as in submit_test: it is kept only when this leave ends a
-- test that is still running (a sheet from an earlier leave must not undo answers saved since).
-- Returns the attempt: submitted when the leave was one too many.
create or replace function public.leave_test_attempt(
  p_attempt_id uuid,
  p_visit uuid,
  p_answers jsonb default null,
  p_seconds_ago integer default 0
)
returns public.test_attempts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attempt public.test_attempts;
  v_left_at timestamptz;
begin
  select * into v_attempt
  from public.test_attempts where id = p_attempt_id and user_id = auth.uid()
  for update;
  if not found then
    perform private.fail('attempt_not_found');
  end if;

  -- Nothing to count: leaving is not watched for this attempt, the student is away already
  -- (this leave is known), or the report comes from a visit that is not the current one (the
  -- visit that replaced it has counted this leave).
  if v_attempt.leaves_allowed is null
     or p_visit is null
     or v_attempt.away_since is not null
     or v_attempt.visit_id is distinct from p_visit then
    return v_attempt;
  end if;

  -- Not a leave if the test was over by then: submitted, or out of time.
  v_left_at := greatest(
    v_attempt.started_at,
    now() - make_interval(secs => greatest(0, coalesce(p_seconds_ago, 0)))
  );
  if v_left_at >= least(coalesce(v_attempt.submitted_at, 'infinity'), v_attempt.deadline_at) then
    return v_attempt;
  end if;

  if v_attempt.leave_count + 1 > v_attempt.leaves_allowed
     and v_attempt.submitted_at is null
     and now() <= v_attempt.deadline_at + interval '60 seconds' then
    -- An answer sheet the test no longer accepts (its questions were changed meanwhile) must
    -- not stop the leave from being counted: the answers saved one by one still stand.
    begin
      perform private.apply_test_answers(v_attempt.id, v_attempt.test_id, p_answers);
    exception when raise_exception then
      null;
    end;
  end if;

  return private.count_test_leave(v_attempt.id, v_left_at);
end;
$$;

revoke all on function public.enter_test_attempt(uuid, uuid, integer, integer) from public, anon;
revoke all on function public.leave_test_attempt(uuid, uuid, jsonb, integer) from public, anon;
grant execute on function public.enter_test_attempt(uuid, uuid, integer, integer) to authenticated;
grant execute on function public.leave_test_attempt(uuid, uuid, jsonb, integer) to authenticated;

-- Seconds a student was away from the test in all: the leaves they came back from, and the one
-- they are on now, which lasts until the attempt ends if they never come back. The leave that
-- ended a test adds nothing: the test was over from then on.
create or replace function private.time_away(
  p_away_seconds integer,
  p_away_since timestamptz,
  p_submitted_at timestamptz,
  p_deadline_at timestamptz,
  p_ended_for_leaving boolean
)
returns integer
language sql
stable
set search_path = ''
as $$
  select p_away_seconds + case
    when p_ended_for_leaving then 0
    else coalesce(
      greatest(0, extract(epoch from (
        least(coalesce(p_submitted_at, now()), p_deadline_at) - p_away_since
      ))::integer),
      0
    )
  end;
$$;

revoke all on function private.time_away(integer, timestamptz, timestamptz, timestamptz, boolean)
  from public;
