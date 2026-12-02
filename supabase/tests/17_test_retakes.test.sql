-- Retakes: tests that allow them can be taken again while open; the best attempt counts.
begin;

select tests.create_user('owner@test.in', 'Centre Owner') as owner_id \gset
select tests.create_user('asha@test.in', 'Asha Kumari') as asha_id \gset
select tests.create_user('ravi@test.in', 'Ravi Kumar') as ravi_id \gset
select private.bootstrap_owner('owner@test.in');

-- r1: open, retakes allowed. r2: open, one attempt only. r3: closed, retakes and late allowed.
insert into public.tests (id, title, duration_minutes, starts_at, ends_at, is_published, allow_late, allow_retake)
values
  ('00000000-0000-0000-0000-0000000000e1', 'Practice test', 30, now() - interval '1 hour', now() + interval '1 hour', true, false, true),
  ('00000000-0000-0000-0000-0000000000e2', 'Unit test', 30, now() - interval '1 hour', now() + interval '1 hour', true, false, false),
  ('00000000-0000-0000-0000-0000000000e3', 'Last week''s practice', 30, now() - interval '8 days', now() - interval '7 days', true, true, true);
insert into public.test_questions (id, test_id, position, prompt, options)
values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000e1', 0, 'Copy?', array['Ctrl+C', 'Ctrl+V']),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000e1', 1, 'Paste?', array['Ctrl+C', 'Ctrl+V']),
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000e2', 0, 'Undo?', array['Ctrl+Z', 'Ctrl+Y']),
  ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-0000000000e3', 0, 'Save?', array['Ctrl+S', 'Ctrl+P']);
insert into public.test_answer_keys (question_id, correct_option)
values ('00000000-0000-0000-0000-0000000000d1', 0), ('00000000-0000-0000-0000-0000000000d2', 1),
       ('00000000-0000-0000-0000-0000000000d3', 0), ('00000000-0000-0000-0000-0000000000d4', 0);

-- One attempt only, as before ---------------------------------------------------------------
select tests.act_as(:'asha_id');

select public.start_test('00000000-0000-0000-0000-0000000000e2');
select tests.check_raises(
  $$select public.retake_test('00000000-0000-0000-0000-0000000000e2')$$,
  'mcc:retake_not_allowed', 'a test without retakes cannot be taken again');

-- Retakes -------------------------------------------------------------------------------------
select id as first from public.start_test('00000000-0000-0000-0000-0000000000e1') \gset
select tests.check_equal(
  (select id from public.retake_test('00000000-0000-0000-0000-0000000000e1')), :'first'::uuid,
  'asking to retake while the attempt is running carries on with it');

-- First attempt: both right (2 marks).
select public.submit_test(:'first', jsonb_build_object(
  '00000000-0000-0000-0000-0000000000d1', 0, '00000000-0000-0000-0000-0000000000d2', 1));

select id as second from public.retake_test('00000000-0000-0000-0000-0000000000e1') \gset
select tests.check(:'second'::uuid <> :'first'::uuid, 'a finished attempt can be followed by a retake');
select tests.check_equal(
  (select attempt_number from public.test_attempts where id = :'second'), 2,
  'the retake is attempt 2');
select tests.check_equal(
  (select deadline_at - started_at from public.test_attempts where id = :'second'),
  interval '30 minutes', 'a retake gets the full duration again');
select tests.check_equal(
  (select id from public.start_test('00000000-0000-0000-0000-0000000000e1')), :'second'::uuid,
  'start_test returns the newest attempt, never a new one');

-- Second attempt: one right (1 mark). The best (2) still counts.
select public.submit_test(:'second', jsonb_build_object(
  '00000000-0000-0000-0000-0000000000d1', 0, '00000000-0000-0000-0000-0000000000d2', 0));

select tests.check_equal(
  (select attempt_id::text || '/' || score || '/' || best_score || '/' || attempt_count || '/' || allow_retake
   from public.my_tests() where id = '00000000-0000-0000-0000-0000000000e1'),
  :'second' || '/1/2/2/true',
  'my_tests shows the newest attempt and its score, the best score and how many attempts');
select tests.check_equal(
  (select attempt_number || '/' || attempt_count || '/' || best_score
   from public.test_attempt_summary(:'second')),
  '2/2/2', 'the summary of a retake says which attempt it is, of how many, and the best score');

-- Ravi takes it once and scores 1; after the window, Asha's best (2) ranks first of two.
select tests.act_as(:'ravi_id');
select id as ravi_attempt from public.start_test('00000000-0000-0000-0000-0000000000e1') \gset
select public.submit_test(:'ravi_attempt', jsonb_build_object('00000000-0000-0000-0000-0000000000d1', 0));

select tests.act_as(:'owner_id');
select tests.check_equal(
  (select string_agg(full_name || ':' || score || ':' || attempt_count, ',' order by score desc)
   from public.test_results('00000000-0000-0000-0000-0000000000e1')),
  'Asha Kumari:2:2,Ravi Kumar:1:1',
  'results show each student once, with their best score and number of attempts');
select tests.check_equal(
  (select attempt_count from public.test_usage where test_id = '00000000-0000-0000-0000-0000000000e1'),
  2, 'the test list counts students who took it, not attempts');
select tests.check_equal(
  (select tests_taken from public.student_progress where id = :'asha_id'), 2::bigint,
  'a student''s tests taken counts tests, not retakes');

select tests.act_as_superuser();
update public.tests set starts_at = now() - interval '2 hours', ends_at = now() - interval '1 minute'
where id = '00000000-0000-0000-0000-0000000000e1';
update public.test_attempts set started_at = now() - interval '90 minutes', deadline_at = now() - interval '61 minutes'
where test_id = '00000000-0000-0000-0000-0000000000e1';

select tests.act_as(:'asha_id');
select tests.check_equal(
  (select rank || ' of ' || rank_out_of from public.test_attempt_summary(:'second')),
  '1 of 2', 'rank compares each student''s best attempt, whichever attempt is opened');
select tests.check_raises(
  $$select public.retake_test('00000000-0000-0000-0000-0000000000e1')$$,
  'mcc:retake_closed', 'no retakes once the test has closed');

-- A late first attempt is allowed (allow_late), but not a late retake.
select id as late_attempt from public.start_test('00000000-0000-0000-0000-0000000000e3') \gset
select public.submit_test(:'late_attempt', '{}'::jsonb);
select tests.check_raises(
  $$select public.retake_test('00000000-0000-0000-0000-0000000000e3')$$,
  'mcc:retake_closed', 'a late attempt cannot be retaken');

-- Staff switch retakes off again: the next retake is refused, attempts made so far stay.
select tests.act_as_superuser();
update public.tests set starts_at = now() - interval '1 hour', ends_at = now() + interval '1 hour', allow_retake = false
where id = '00000000-0000-0000-0000-0000000000e1';
select tests.act_as(:'asha_id');
select tests.check_raises(
  $$select public.retake_test('00000000-0000-0000-0000-0000000000e1')$$,
  'mcc:retake_not_allowed', 'switching retakes off stops further retakes');
select tests.check_equal(
  (select count(*) from public.test_attempts where test_id = '00000000-0000-0000-0000-0000000000e1' and user_id = :'asha_id'),
  2::bigint, 'switching retakes off keeps the attempts already made');

-- A student cannot set their own attempt number or write attempts directly.
select tests.check_raises(
  format($$insert into public.test_attempts (test_id, user_id, deadline_at, attempt_number)
           values ('00000000-0000-0000-0000-0000000000e1', %L, now() + interval '1 hour', 9)$$, :'asha_id'),
  'permission denied', 'a student cannot create an attempt directly');

rollback;
