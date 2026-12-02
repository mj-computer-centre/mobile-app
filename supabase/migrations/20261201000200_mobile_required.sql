-- A student's mobile number is required, and the database holds to it.
--
-- The app has always asked for it on the one-time form after Google sign-in, and keeps the
-- student on that form until it is saved. That was the app's rule only: someone calling the API
-- directly could skip the form and still read lessons and start tests. Now:
--
-- 1. A profile cannot be marked complete without a mobile number, and a completed profile cannot
--    lose its number.
-- 2. Lessons (the videos and PDFs) are readable only by staff and by students who have given
--    their number. `course_tree` runs as the caller, so it leaves lessons out the same way.
-- 3. `start_test` refuses a student who has not given their number.
--
-- Staff never fill in the form, so none of this applies to them. A visitor's public pages read
-- through the `public_*` functions and are unchanged.

-- 1. Complete means a mobile number -------------------------------------------------------------

-- Production had none of these when this was written (every completed profile had a number);
-- any that exist elsewhere go back to the form instead of failing the migration.
update public.profiles
set profile_completed_at = null
where profile_completed_at is not null and phone is null;

alter table public.profiles
  add constraint profiles_completed_has_phone
  check (profile_completed_at is null or phone is not null);

comment on column public.profiles.profile_completed_at is
  'Set when the student saves the one-time form; needs a mobile number (profiles_completed_has_phone).';

-- 2. Who may learn ------------------------------------------------------------------------------

-- Staff, or a student who has saved the form with their mobile number.
create or replace function private.can_learn()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_staff()
    or exists (
      select 1
      from public.profiles p
      where p.id = auth.uid() and p.profile_completed_at is not null and p.phone is not null
    );
$$;

revoke all on function private.can_learn() from public;
grant execute on function private.can_learn() to authenticated, service_role;

drop policy "lessons: visible through a published course, all for staff" on public.lessons;
create policy "lessons: to students with a mobile number, all for staff"
  on public.lessons for select to authenticated
  using (
    (select private.is_staff())
    or ((select private.can_learn()) and id in (select private.visible_lesson_ids()))
  );

-- 3. Tests --------------------------------------------------------------------------------------

-- As in 20261128000200_tests_access.sql, with the mobile-number check after the sign-in check.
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

  select * into v_attempt
  from public.test_attempts where test_id = p_test_id and user_id = v_user_id;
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

  insert into public.test_attempts (test_id, user_id, started_at, deadline_at, is_late)
  values (
    p_test_id,
    v_user_id,
    v_now,
    case
      when v_late then v_now + make_interval(mins => v_test.duration_minutes)
      else least(v_now + make_interval(mins => v_test.duration_minutes), v_test.ends_at)
    end,
    v_late
  )
  on conflict (test_id, user_id) do nothing
  returning * into v_attempt;

  if v_attempt.id is null then
    -- Two taps at once: the other request created the attempt.
    select * into v_attempt
    from public.test_attempts where test_id = p_test_id and user_id = v_user_id;
  end if;
  return v_attempt;
end;
$$;

revoke all on function public.start_test(uuid) from public, anon;
grant execute on function public.start_test(uuid) to authenticated;
