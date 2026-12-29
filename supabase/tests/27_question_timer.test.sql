-- A time for each question: the questions come one at a time, on the database's clock.
begin;

select tests.create_user('owner@test.in', 'Centre Owner') as owner_id \gset
select tests.create_user('asha@test.in', 'Asha Kumari') as asha_id \gset
select tests.create_user('ravi@test.in', 'Ravi Kumar') as ravi_id \gset
select tests.create_user('meena@test.in', 'Meena Devi') as meena_id \gset
select private.bootstrap_owner('owner@test.in');

-- Time passing for one attempt: now() stands still inside a test, so the attempt is moved back.
create function tests.time_passes(p_attempt_id uuid, p_seconds integer)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.test_attempts
  set started_at = started_at - make_interval(secs => p_seconds),
      question_started_at = question_started_at - make_interval(secs => p_seconds),
      deadline_at = deadline_at - make_interval(secs => p_seconds),
      submitted_at = submitted_at - make_interval(secs => p_seconds)
  where id = p_attempt_id;
$$;
grant execute on function tests.time_passes(uuid, integer) to authenticated;

-- t1: three questions, 30 seconds each, retakes allowed. t2: the whole-test clock of before.
-- t3: 30 seconds each, but it closes 45 seconds from now.
insert into public.tests (id, title, duration_minutes, starts_at, ends_at, is_published, allow_retake, question_seconds)
values
  ('00000000-0000-0000-0000-0000000000a1', 'Speed test', 30, now() - interval '1 hour', now() + interval '2 hours', true, true, 30),
  ('00000000-0000-0000-0000-0000000000a2', 'Unit test', 30, now() - interval '1 hour', now() + interval '2 hours', true, false, null),
  ('00000000-0000-0000-0000-0000000000a3', 'Closing soon', 30, now() - interval '1 hour', now() + interval '45 seconds', true, false, 30);
insert into public.test_questions (id, test_id, position, prompt, options)
values
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a1', 1, 'Paste?', array['Ctrl+C', 'Ctrl+V']),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 0, 'Copy?', array['Ctrl+C', 'Ctrl+V']),
  ('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000a1', 2, 'Undo?', array['Ctrl+Z', 'Ctrl+Y']),
  ('00000000-0000-0000-0000-0000000000b4', '00000000-0000-0000-0000-0000000000a2', 0, 'Save?', array['Ctrl+S', 'Ctrl+P']),
  ('00000000-0000-0000-0000-0000000000b5', '00000000-0000-0000-0000-0000000000a3', 0, 'Bold?', array['Ctrl+B', 'Ctrl+I']),
  ('00000000-0000-0000-0000-0000000000b6', '00000000-0000-0000-0000-0000000000a3', 1, 'Print?', array['Ctrl+S', 'Ctrl+P']);
insert into public.test_answer_keys (question_id, correct_option)
values ('00000000-0000-0000-0000-0000000000b1', 0), ('00000000-0000-0000-0000-0000000000b2', 1),
       ('00000000-0000-0000-0000-0000000000b3', 0), ('00000000-0000-0000-0000-0000000000b4', 0),
       ('00000000-0000-0000-0000-0000000000b5', 0), ('00000000-0000-0000-0000-0000000000b6', 1);

-- The rule, and how long the test lasts ---------------------------------------------------------
select tests.check_raises(
  $$update public.tests set question_seconds = 5 where id = '00000000-0000-0000-0000-0000000000a1'$$,
  'tests_question_seconds_check', 'a question gets 10 seconds at least');
select tests.check_raises(
  $$update public.tests set question_seconds = 601 where id = '00000000-0000-0000-0000-0000000000a1'$$,
  'tests_question_seconds_check', 'and 10 minutes at most');
select tests.check_equal(
  (select duration_minutes from public.tests where id = '00000000-0000-0000-0000-0000000000a1'),
  2, 'a timed test lasts as long as its questions: 3 × 30 seconds, rounded up to 2 minutes');
select tests.check_equal(
  (select duration_minutes from public.tests where id = '00000000-0000-0000-0000-0000000000a2'),
  30, 'a test with one clock keeps the minutes it was given');

insert into public.test_questions (id, test_id, position, prompt, options)
values ('00000000-0000-0000-0000-0000000000b9', '00000000-0000-0000-0000-0000000000a1', 3, 'Cut?', array['Ctrl+X', 'Ctrl+C']),
       ('00000000-0000-0000-0000-0000000000b8', '00000000-0000-0000-0000-0000000000a1', 4, 'Find?', array['Ctrl+F', 'Ctrl+H']);
select tests.check_equal(
  (select duration_minutes from public.tests where id = '00000000-0000-0000-0000-0000000000a1'),
  3, 'two more questions make it longer: 5 × 30 seconds is 3 minutes');
delete from public.test_questions
where id in ('00000000-0000-0000-0000-0000000000b9', '00000000-0000-0000-0000-0000000000b8');
select tests.check_equal(
  (select duration_minutes from public.tests where id = '00000000-0000-0000-0000-0000000000a1'),
  2, 'taking them away makes it shorter again');
update public.tests set duration_minutes = 45 where id = '00000000-0000-0000-0000-0000000000a1';
select tests.check_equal(
  (select duration_minutes from public.tests where id = '00000000-0000-0000-0000-0000000000a1'),
  2, 'the minutes of a timed test cannot be set by hand');

select tests.act_as(:'asha_id');
select tests.check_equal(
  (select string_agg(coalesce(question_seconds::text, 'off'), ',' order by title) from public.my_tests()),
  '30,30,off', 'my_tests tells a student each test''s time for each question before they start');

-- An older build of the app ---------------------------------------------------------------------
select tests.check_raises(
  $$select public.start_test('00000000-0000-0000-0000-0000000000a1')$$,
  'mcc:app_update_required', 'an app that cannot time questions does not start a timed test');
select tests.check_raises(
  $$select public.retake_test('00000000-0000-0000-0000-0000000000a1')$$,
  'mcc:app_update_required', 'nor does it start one by asking to retake');
select tests.check_equal(
  (select count(*) from public.test_attempts where user_id = :'asha_id'), 0::bigint,
  'and the clock has not started');
select tests.check(
  (select question_seconds is null from public.start_test('00000000-0000-0000-0000-0000000000a2')),
  'it starts a test with one clock, as before');

-- Starting ----------------------------------------------------------------------------------------
select id as asha_a1 from public.start_test('00000000-0000-0000-0000-0000000000a1', true) \gset
select tests.check_equal(
  (select question_seconds || '/' || question_index || '/' || (question_started_at = started_at)
     || '/' || extract(epoch from deadline_at - started_at)::integer
   from public.test_attempts where id = :'asha_a1'),
  '30/0/true/90', 'a timed attempt starts on the first question, with 3 × 30 seconds in all');
select tests.check_equal(
  (select question_ids from public.test_attempts where id = :'asha_a1'),
  array['00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b2',
        '00000000-0000-0000-0000-0000000000b3']::uuid[],
  'it keeps the questions in the test''s order');
select tests.check_equal(
  (select attempt_question_seconds from public.my_tests() where id = '00000000-0000-0000-0000-0000000000a1'),
  30, 'my_tests says the attempt is timed question by question');
select tests.check_equal(
  (select count(*) from public.test_questions where test_id = '00000000-0000-0000-0000-0000000000a1'),
  0::bigint, 'while it runs, the questions cannot be read all at once');
select tests.check_equal(
  (select count(*) from public.test_questions where test_id = '00000000-0000-0000-0000-0000000000a2'),
  1::bigint, 'a test with one clock shows its questions once started, as before');

select tests.check_equal(
  (select question_index || '/' || question_count || '/' || prompt || '/'
     || extract(epoch from question_ends_at - question_started_at)::integer || '/'
     || (selected_option is null)
   from public.current_test_question(:'asha_a1')),
  '0/3/Copy?/30/true', 'the first question comes with its 30 seconds');

-- Answering ---------------------------------------------------------------------------------------
select public.save_test_answers(:'asha_a1', jsonb_build_object(
  '00000000-0000-0000-0000-0000000000b1', 1,
  '00000000-0000-0000-0000-0000000000b2', 1,
  '00000000-0000-0000-0000-0000000000b4', 0));
select tests.check_equal(
  (select string_agg(question_id::text || '=' || selected_option, ',') from public.test_answers
   where attempt_id = :'asha_a1'),
  '00000000-0000-0000-0000-0000000000b1=1',
  'only the question on screen takes an answer: one for a later question, or another test, is dropped');
select tests.check_equal(
  (select selected_option from public.current_test_question(:'asha_a1')), 1,
  'the question comes back with the answer chosen');

select tests.check_equal(
  (select question_index || '/' || prompt from public.next_test_question(:'asha_a1', 0,
     jsonb_build_object('00000000-0000-0000-0000-0000000000b1', 0))),
  '1/Paste?', 'Next keeps the answer that comes with it and brings the second question');
select tests.check_equal(
  (select selected_option from public.test_answers
   where attempt_id = :'asha_a1' and question_id = '00000000-0000-0000-0000-0000000000b1'),
  0, 'the answer sent with Next is the one kept');
select tests.check_equal(
  (select extract(epoch from deadline_at - now()) from public.test_attempts where id = :'asha_a1'),
  60::numeric, 'moving on early leaves the two questions to come their full time');
select tests.check_equal(
  (select question_index from public.next_test_question(:'asha_a1', 0)), 1,
  'the same press arriving twice does not skip a question');
select public.save_test_answers(:'asha_a1', jsonb_build_object('00000000-0000-0000-0000-0000000000b1', 1));
select tests.check_equal(
  (select selected_option from public.test_answers
   where attempt_id = :'asha_a1' and question_id = '00000000-0000-0000-0000-0000000000b1'),
  0, 'a question left with Next cannot be answered again');

-- The clock moves on by itself --------------------------------------------------------------------
select public.save_test_answers(:'asha_a1', jsonb_build_object('00000000-0000-0000-0000-0000000000b2', 0));
select tests.time_passes(:'asha_a1', 33);
select tests.check_equal(
  (select question_index || '/' || prompt || '/' || extract(epoch from question_ends_at - now())::integer
   from public.current_test_question(:'asha_a1')),
  '2/Undo?/27', 'when a question''s time is up the next one comes, without a press');
select public.save_test_answers(:'asha_a1', jsonb_build_object('00000000-0000-0000-0000-0000000000b2', 1));
select tests.check_equal(
  (select selected_option from public.test_answers
   where attempt_id = :'asha_a1' and question_id = '00000000-0000-0000-0000-0000000000b2'),
  1, 'an answer sent in the last moment of a question still counts a few seconds after');
select tests.time_passes(:'asha_a1', 8);
select public.save_test_answers(:'asha_a1', jsonb_build_object('00000000-0000-0000-0000-0000000000b2', 0));
select tests.check_equal(
  (select selected_option from public.test_answers
   where attempt_id = :'asha_a1' and question_id = '00000000-0000-0000-0000-0000000000b2'),
  1, 'but not 11 seconds after');
select tests.check_equal(
  (select question_index from public.next_test_question(:'asha_a1', 1)), 2,
  'a Next for a question whose time ran out first changes nothing');

-- The last question ---------------------------------------------------------------------------------
select tests.check(
  (select question_id is null and question_index = 3 and submitted_at is not null
   from public.next_test_question(:'asha_a1', 2,
     jsonb_build_object('00000000-0000-0000-0000-0000000000b3', 1))),
  'Next on the last question submits the test');
select tests.check_equal(
  (select score from public.my_tests() where id = '00000000-0000-0000-0000-0000000000a1'),
  2, 'and it is marked: two right of three');
select tests.check_equal(
  (select count(*) from public.test_questions where test_id = '00000000-0000-0000-0000-0000000000a1'),
  3::bigint, 'once it is over the questions can be read again');
select tests.check_raises(
  $$select public.save_test_answers('$$ || :'asha_a1' || $$', '{}'::jsonb)$$,
  'mcc:test_already_submitted', 'nothing is saved after that');

-- A retake starts the clock again.
select id as asha_retake from public.retake_test('00000000-0000-0000-0000-0000000000a1', true) \gset
select tests.check_equal(
  (select question_index || '/' || prompt from public.current_test_question(:'asha_retake')),
  '0/Copy?', 'a retake starts again at the first question');
select tests.check_equal(
  (select count(*) from public.test_questions where test_id = '00000000-0000-0000-0000-0000000000a1'),
  0::bigint, 'and hides the questions again while it runs');

-- Running out of time ---------------------------------------------------------------------------
select tests.act_as(:'ravi_id');
select id as ravi_a1 from public.start_test('00000000-0000-0000-0000-0000000000a1', true) \gset
select public.save_test_answers(:'ravi_a1', jsonb_build_object('00000000-0000-0000-0000-0000000000b1', 0));
select tests.time_passes(:'ravi_a1', 95);
select tests.check(
  (select question_index = 3 and question_id is null from public.current_test_question(:'ravi_a1')),
  'when the last question''s time is up the test is over');
select tests.check_equal(
  (select score from public.my_tests() where id = '00000000-0000-0000-0000-0000000000a1'),
  1, 'and marked, though Submit was never pressed');
select public.submit_test(:'ravi_a1', jsonb_build_object(
  '00000000-0000-0000-0000-0000000000b1', 1,
  '00000000-0000-0000-0000-0000000000b3', 0));
select tests.check_equal(
  (select string_agg(question_id::text || '=' || selected_option, ',' order by question_id)
   from public.test_answers where attempt_id = :'ravi_a1'),
  '00000000-0000-0000-0000-0000000000b1=0,00000000-0000-0000-0000-0000000000b3=0',
  'Submit after the time ran out keeps the last question''s answer, and changes no earlier one');

-- The closing time comes first -----------------------------------------------------------------
select tests.act_as(:'meena_id');
select id as meena_a3 from public.start_test('00000000-0000-0000-0000-0000000000a3', true) \gset
select tests.check_equal(
  (select extract(epoch from deadline_at - started_at) from public.test_attempts where id = :'meena_a3'),
  45::numeric, 'a timed attempt ends at the closing time when that is sooner');
select tests.time_passes(:'meena_a3', 20);
select tests.check_equal(
  (select extract(epoch from question_ends_at - now())::integer
   from public.next_test_question(:'meena_a3', 0)),
  25, 'and its last question gets only the time left before closing');

-- Somebody else's attempt -------------------------------------------------------------------------
select tests.check_equal(
  (select count(*) from public.current_test_question(:'asha_retake')), 0::bigint,
  'a student cannot see where another stands');
select tests.check_raises(
  $$select * from public.next_test_question('$$ || :'asha_retake' || $$', 0)$$,
  'mcc:attempt_not_found', 'or move them on');
select tests.act_as(:'asha_id');
select id as asha_a2 from public.start_test('00000000-0000-0000-0000-0000000000a2') \gset
select tests.check_equal(
  (select count(*) from public.current_test_question(:'asha_a2')), 0::bigint,
  'a test with one clock has no "current question"');

-- Changing the test while it is taken -------------------------------------------------------------
select tests.act_as(:'owner_id');
update public.tests set question_seconds = 60 where id = '00000000-0000-0000-0000-0000000000a1';
select tests.check_equal(
  (select question_seconds from public.test_attempts where id = :'asha_retake'), 30,
  'an attempt keeps the time it started with');
select tests.check_equal(
  (select duration_minutes from public.tests where id = '00000000-0000-0000-0000-0000000000a1'),
  3, 'the test''s minutes follow the new time: 3 × 1 minute');

select tests.act_as_anon();
select tests.check_raises(
  $$select * from public.current_test_question('$$ || :'asha_retake' || $$')$$,
  'permission denied', 'a visitor asks nothing about a test');

rollback;
