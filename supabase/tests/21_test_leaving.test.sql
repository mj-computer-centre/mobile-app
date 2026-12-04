-- Leaving a test: the app reports leaving and coming back; the database counts and decides.
begin;

select tests.create_user('owner@test.in', 'Centre Owner') as owner_id \gset
select tests.create_user('asha@test.in', 'Asha Kumari') as asha_id \gset
select tests.create_user('ravi@test.in', 'Ravi Kumar') as ravi_id \gset
select tests.create_user('meena@test.in', 'Meena Devi') as meena_id \gset
select tests.create_user('sonu@test.in', 'Sonu Raj') as sonu_id \gset
select tests.create_user('gita@test.in', 'Gita Rani') as gita_id \gset
select private.bootstrap_owner('owner@test.in');

-- a1: one warning. a2: submitted the first time. a3: not watched. a4: one warning, retakes.
insert into public.tests (id, title, duration_minutes, starts_at, ends_at, is_published, allow_retake, leaves_allowed)
values
  ('00000000-0000-0000-0000-0000000000a1', 'Monthly test', 30, now() - interval '1 hour', now() + interval '2 hours', true, false, 1),
  ('00000000-0000-0000-0000-0000000000a2', 'Final test', 30, now() - interval '1 hour', now() + interval '2 hours', true, false, 0),
  ('00000000-0000-0000-0000-0000000000a3', 'Practice quiz', 30, now() - interval '1 hour', now() + interval '2 hours', true, false, null),
  ('00000000-0000-0000-0000-0000000000a4', 'Weekly practice', 30, now() - interval '1 hour', now() + interval '2 hours', true, true, 1);
insert into public.test_questions (id, test_id, position, prompt, options)
values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a1', 0, 'Copy?', array['Ctrl+C', 'Ctrl+V']),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a1', 1, 'Paste?', array['Ctrl+C', 'Ctrl+V']),
  ('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000a2', 0, 'Undo?', array['Ctrl+Z', 'Ctrl+Y']),
  ('00000000-0000-0000-0000-0000000000b4', '00000000-0000-0000-0000-0000000000a3', 0, 'Save?', array['Ctrl+S', 'Ctrl+P']),
  ('00000000-0000-0000-0000-0000000000b5', '00000000-0000-0000-0000-0000000000a4', 0, 'Print?', array['Ctrl+S', 'Ctrl+P']),
  ('00000000-0000-0000-0000-0000000000b6', '00000000-0000-0000-0000-0000000000a4', 1, 'Bold?', array['Ctrl+B', 'Ctrl+I']);
insert into public.test_answer_keys (question_id, correct_option)
values ('00000000-0000-0000-0000-0000000000b1', 0), ('00000000-0000-0000-0000-0000000000b2', 1),
       ('00000000-0000-0000-0000-0000000000b3', 0), ('00000000-0000-0000-0000-0000000000b4', 0),
       ('00000000-0000-0000-0000-0000000000b5', 1), ('00000000-0000-0000-0000-0000000000b6', 0);

-- The rule ------------------------------------------------------------------------------------
select tests.check_raises(
  $$update public.tests set leaves_allowed = 2 where id = '00000000-0000-0000-0000-0000000000a1'$$,
  'tests_leaves_allowed_check', 'the rule is one warning, none, or not watched: nothing else');

select tests.act_as(:'asha_id');
select tests.check_equal(
  tests.rows_affected($$update public.tests set leaves_allowed = null where id = '00000000-0000-0000-0000-0000000000a1'$$),
  0, 'a student cannot change a test''s leaving rule');
select tests.check_equal(
  (select string_agg(coalesce(leaves_allowed::text, 'off'), ',' order by title) from public.my_tests()),
  '0,1,off,1', 'my_tests tells a student each test''s leaving rule before they start');

-- One warning, then submitted -----------------------------------------------------------------
select id as asha_a1 from public.start_test('00000000-0000-0000-0000-0000000000a1') \gset
select tests.check_equal(
  (select leaves_allowed || '/' || leave_count || '/' || coalesce(visit_id::text, 'no visit')
   from public.test_attempts where id = :'asha_a1'),
  '1/0/no visit', 'an attempt takes its test''s rule when it starts, and has no visit yet');
select tests.check_equal(
  (select attempt_leaves_allowed from public.my_tests() where id = '00000000-0000-0000-0000-0000000000a1'),
  1::smallint, 'my_tests tells the app which rule the attempt is under');

select tests.check_equal(
  (select leave_count from public.leave_test_attempt(:'asha_a1', null)),
  0, 'a leave without a visit is not a report at all');
select tests.check_equal(
  (select visit_id::text || '/' || leave_count
   from public.enter_test_attempt(:'asha_a1', '10000000-0000-0000-0000-000000000001')),
  '10000000-0000-0000-0000-000000000001/0', 'opening the test starts the first visit');
select tests.check_equal(
  (select leave_count from public.enter_test_attempt(:'asha_a1', '10000000-0000-0000-0000-000000000001')),
  0, 'the same visit reported twice changes nothing');

-- She has saved one answer. A leave that does not end the test leaves the answers alone, so a
-- report that arrives late cannot undo what was saved after it.
select public.save_test_answers(:'asha_a1', jsonb_build_object('00000000-0000-0000-0000-0000000000b1', 1));
select tests.check_equal(
  (select leave_count || '/' || (away_since is not null) || '/' || (submitted_at is null) || '/' || ended_for_leaving
   from public.leave_test_attempt(:'asha_a1', '10000000-0000-0000-0000-000000000001',
     jsonb_build_object('00000000-0000-0000-0000-0000000000b1', 0))),
  '1/true/true/false', 'the first leave is counted, and the test goes on');
select tests.check_equal(
  (select selected_option from public.test_answers
   where attempt_id = :'asha_a1' and question_id = '00000000-0000-0000-0000-0000000000b1'),
  1, 'the sheet sent with a leave that does not end the test is not applied');
select tests.check_equal(
  (select leave_count from public.leave_test_attempt(:'asha_a1', '10000000-0000-0000-0000-000000000001')),
  1, 'the same leave reported twice is counted once');
select tests.check_equal(
  (select leave_count || '/' || (away_since is not null)
   from public.enter_test_attempt(:'asha_a1', '10000000-0000-0000-0000-000000000001')),
  '1/true', 'a late copy of the first visit''s report does not bring the student back');

-- She is away for a minute and a half, then comes back on a new visit.
select tests.act_as_superuser();
update public.test_attempts
set started_at = now() - interval '10 minutes', away_since = now() - interval '90 seconds'
where id = :'asha_a1';
select tests.act_as(:'asha_id');
select tests.check_equal(
  (select leave_count || '/' || away_seconds || '/' || (away_since is null) || '/' || visit_id
   from public.enter_test_attempt(:'asha_a1', '10000000-0000-0000-0000-000000000002')),
  '1/90/true/10000000-0000-0000-0000-000000000002',
  'coming back ends the leave and records how long it lasted, without counting it again');
select tests.check_equal(
  (select leave_count || '/' || away_seconds
   from public.enter_test_attempt(:'asha_a1', '10000000-0000-0000-0000-000000000002', 20)),
  '1/90', 'the return reported twice changes nothing');
select tests.check_equal(
  (select leave_count || '/' || visit_id
   from public.enter_test_attempt(:'asha_a1', '10000000-0000-0000-0000-000000000001')),
  '1/10000000-0000-0000-0000-000000000002',
  'a copy of an older visit''s report, arriving after a newer visit, is not a new visit');
select tests.check_equal(
  (select leave_count from public.leave_test_attempt(:'asha_a1', '10000000-0000-0000-0000-000000000001')),
  1, 'a leave reported by a visit that is over is not counted');

-- The second leave is one too many: submitted, with the answers she had chosen.
select tests.check_equal(
  (select leave_count || '/' || (submitted_at is not null) || '/' || ended_for_leaving || '/' || (away_since is not null)
   from public.leave_test_attempt(:'asha_a1', '10000000-0000-0000-0000-000000000002',
     jsonb_build_object('00000000-0000-0000-0000-0000000000b1', 0, '00000000-0000-0000-0000-0000000000b2', 1))),
  '2/true/true/true', 'the second leave submits a test that gives one warning');
select tests.check_equal(
  (select score || '/' || leaves_allowed || '/' || leave_count || '/' || away_seconds || '/' || ended_for_leaving || '/' || watched
   from public.test_attempt_summary(:'asha_a1')),
  '2/1/2/90/true/true', 'her result counts the answers sent with the last leave, and says why it ended');
select tests.check_equal(
  (select leave_count from public.leave_test_attempt(:'asha_a1', '10000000-0000-0000-0000-000000000002')),
  2, 'the leave that ended the test, reported again, is not counted again');
select tests.check_raises(
  format($$select public.save_test_answers(%L, '{}'::jsonb)$$, :'asha_a1'),
  'mcc:test_already_submitted', 'no answers are taken after a test was submitted for leaving');
select tests.check_equal(
  (select leave_count || '/' || visit_id
   from public.enter_test_attempt(:'asha_a1', '10000000-0000-0000-0000-000000000003')),
  '2/10000000-0000-0000-0000-000000000002', 'nothing is counted once the attempt is over');

-- Submitted the first time ----------------------------------------------------------------------
select tests.act_as(:'ravi_id');
select id as ravi_a2 from public.start_test('00000000-0000-0000-0000-0000000000a2') \gset
select public.enter_test_attempt(:'ravi_a2', '20000000-0000-0000-0000-000000000001');
select tests.check_equal(
  (select leave_count || '/' || (submitted_at is not null) || '/' || ended_for_leaving
   from public.leave_test_attempt(:'ravi_a2', '20000000-0000-0000-0000-000000000001',
     jsonb_build_object('00000000-0000-0000-0000-0000000000b3', 0))),
  '1/true/true', 'the first leave submits a test that gives no warning');
select tests.check_equal(
  (select score from public.test_attempt_summary(:'ravi_a2')), 1,
  'the answers he had chosen are marked');

-- A sheet the test no longer accepts does not stop the leave that ends it from being counted.
select tests.act_as(:'sonu_id');
select id as sonu_a2 from public.start_test('00000000-0000-0000-0000-0000000000a2') \gset
select public.enter_test_attempt(:'sonu_a2', '40000000-0000-0000-0000-000000000001');
select public.save_test_answers(:'sonu_a2', jsonb_build_object('00000000-0000-0000-0000-0000000000b3', 0));
select tests.check_equal(
  (select leave_count || '/' || ended_for_leaving
   from public.leave_test_attempt(:'sonu_a2', '40000000-0000-0000-0000-000000000001',
     jsonb_build_object('00000000-0000-0000-0000-0000000000b1', 1))),
  '1/true', 'a leave is counted even when its answers are for another test');
select tests.check_equal(
  (select score from public.test_attempt_summary(:'sonu_a2')), 1,
  'and the answers saved before it stand');

-- A leave nobody reported ----------------------------------------------------------------------
-- Meena's app was closed before it could say she left: she comes back on a new visit.
select tests.act_as(:'meena_id');
select id as meena_a1 from public.start_test('00000000-0000-0000-0000-0000000000a1') \gset
select tests.act_as_superuser();
update public.test_attempts set started_at = now() - interval '10 minutes' where id = :'meena_a1';
select tests.act_as(:'meena_id');
select public.enter_test_attempt(:'meena_a1', '30000000-0000-0000-0000-000000000001');
select tests.check_equal(
  (select leave_count || '/' || away_seconds || '/' || (submitted_at is null) || '/' || visit_id
   from public.enter_test_attempt(:'meena_a1', '30000000-0000-0000-0000-000000000002', 40)),
  '1/40/true/30000000-0000-0000-0000-000000000002',
  'a new visit while the last was never closed is a leave, with the time the app measured');
select tests.check_equal(
  (select leave_count || '/' || away_seconds
   from public.enter_test_attempt(:'meena_a1', '30000000-0000-0000-0000-000000000002', 40)),
  '1/40', 'and it is counted once however often the app says so');
select tests.check_equal(
  (select leave_count || '/' || away_seconds || '/' || (submitted_at is not null) || '/' || ended_for_leaving
   from public.enter_test_attempt(:'meena_a1', '30000000-0000-0000-0000-000000000003', 999999)),
  '2/600/true/true',
  'the second unreported leave submits the test; time away never passes the attempt''s ten minutes');

-- A report that arrives late --------------------------------------------------------------------
-- Gita left with no connection, four minutes before her time ran out. Her phone tells the
-- database a minute after it did: the leave still counts, because of when it happened.
select tests.act_as(:'gita_id');
select id as gita_a2 from public.start_test('00000000-0000-0000-0000-0000000000a2') \gset
select public.enter_test_attempt(:'gita_a2', '50000000-0000-0000-0000-000000000001');
select tests.act_as_superuser();
update public.test_attempts
set started_at = now() - interval '31 minutes', deadline_at = now() - interval '1 minute'
where id = :'gita_a2';
select tests.act_as(:'gita_id');
select tests.check_equal(
  (select leave_count from public.leave_test_attempt(:'gita_a2', '50000000-0000-0000-0000-000000000001', null, 30)),
  0, 'leaving after the time is up is not leaving the test');
select tests.check_equal(
  (select leave_count || '/' || ended_for_leaving || '/' || (submitted_at = deadline_at)
   from public.leave_test_attempt(:'gita_a2', '50000000-0000-0000-0000-000000000001',
     jsonb_build_object('00000000-0000-0000-0000-0000000000b3', 0), 300)),
  '1/true/true', 'a leave made in time and reported late ends the test at its deadline');
select tests.check_equal(
  (select score || '/' || away_seconds from public.test_attempt_summary(:'gita_a2')), '1/0',
  'its answers still count inside the minute of grace; the leave that ends a test adds no time away');

-- The same on a test that gives one warning: she left at minute 5, came back after twenty
-- seconds, and left again at minute 10, all with no connection. Everything arrives a minute
-- after her time ran out, and is counted as it would have been in time.
select id as gita_a1 from public.start_test('00000000-0000-0000-0000-0000000000a1') \gset
select public.enter_test_attempt(:'gita_a1', '50000000-0000-0000-0000-000000000002');
select tests.act_as_superuser();
update public.test_attempts
set started_at = now() - interval '31 minutes', deadline_at = now() - interval '1 minute'
where id = :'gita_a1';
select tests.act_as(:'gita_id');
select public.leave_test_attempt(:'gita_a1', '50000000-0000-0000-0000-000000000002', null, 1560);
select tests.check_equal(
  (select leave_count || '/' || away_seconds || '/' || (away_since is null)
   from public.enter_test_attempt(:'gita_a1', '50000000-0000-0000-0000-000000000003', 20, 1540)),
  '1/20/true', 'a return reported after the deadline still ends the leave it belongs to');
select tests.check_equal(
  (select leave_count || '/' || ended_for_leaving || '/' || (submitted_at = deadline_at)
   from public.leave_test_attempt(:'gita_a1', '50000000-0000-0000-0000-000000000003',
     jsonb_build_object('00000000-0000-0000-0000-0000000000b1', 0), 1260)),
  '2/true/true', 'and the second leave, reported just as late, ends the test');
select tests.check_equal(
  (select score || '/' || away_seconds from public.test_attempt_summary(:'gita_a1')), '1/20',
  'her result is the one she would have had with a connection');
select tests.check_equal(
  (select leave_count || '/' || visit_id
   from public.enter_test_attempt(:'gita_a1', '50000000-0000-0000-0000-000000000004', null, 30)),
  '2/50000000-0000-0000-0000-000000000003', 'a visit that began after the test was over is nothing');

-- Meena's phone had no connection from the start of a test: its first report arrives after her
-- time is up. The attempt was watched all the same, and is not taken for an older app's.
select tests.act_as(:'meena_id');
select id as meena_a2 from public.start_test('00000000-0000-0000-0000-0000000000a2') \gset
select tests.act_as_superuser();
update public.test_attempts
set started_at = now() - interval '31 minutes', deadline_at = now() - interval '1 minute'
where id = :'meena_a2';
select tests.act_as(:'meena_id');
select public.enter_test_attempt(:'meena_a2', '30000000-0000-0000-0000-000000000009', null, 1800);
select tests.check_equal(
  (select leave_count || '/' || watched from public.test_attempt_summary(:'meena_a2')), '0/true',
  'a first visit reported after the deadline still shows the attempt was watched');

-- Sonu left once, came back, and submitted by hand before the report of that leave got through.
select tests.act_as(:'sonu_id');
select id as sonu_a1 from public.start_test('00000000-0000-0000-0000-0000000000a1') \gset
select tests.act_as_superuser();
update public.test_attempts set started_at = now() - interval '20 minutes' where id = :'sonu_a1';
select tests.act_as(:'sonu_id');
select public.enter_test_attempt(:'sonu_a1', '40000000-0000-0000-0000-000000000002');
select public.submit_test(:'sonu_a1', jsonb_build_object('00000000-0000-0000-0000-0000000000b1', 0));
select tests.check_equal(
  (select leave_count from public.leave_test_attempt(:'sonu_a1', '40000000-0000-0000-0000-000000000002', null, 0)),
  0, 'leaving after submitting is not leaving the test');
select tests.check_equal(
  (select leave_count || '/' || ended_for_leaving
   from public.leave_test_attempt(:'sonu_a1', '40000000-0000-0000-0000-000000000002', null, 120)),
  '1/false', 'a leave from before the submit is counted when its report arrives, and only marked');
select public.enter_test_attempt(:'sonu_a1', '40000000-0000-0000-0000-000000000003', 20, 100);
select tests.check_equal(
  (select leave_count || '/' || away_seconds from public.test_attempt_summary(:'sonu_a1')), '1/20',
  'his return, reported late too, ends that leave: away for twenty seconds, not until the submit');

-- Away until the end: the time away runs to the deadline, and coming back then changes nothing.
select tests.act_as(:'ravi_id');
select id as ravi_a1 from public.start_test('00000000-0000-0000-0000-0000000000a1') \gset
select public.enter_test_attempt(:'ravi_a1', '20000000-0000-0000-0000-000000000002');
select public.leave_test_attempt(:'ravi_a1', '20000000-0000-0000-0000-000000000002');
select tests.act_as_superuser();
update public.test_attempts
set started_at = now() - interval '31 minutes', deadline_at = now() - interval '1 minute',
    away_since = now() - interval '5 minutes'
where id = :'ravi_a1';
select tests.act_as(:'ravi_id');
select tests.check_equal(
  (select leave_count || '/' || (away_since is not null)
   from public.enter_test_attempt(:'ravi_a1', '20000000-0000-0000-0000-000000000003')),
  '1/true', 'coming back after time is up changes nothing');
select tests.check_equal(
  (select leave_count || '/' || away_seconds || '/' || ended_for_leaving || '/' || is_finished
   from public.test_attempt_summary(:'ravi_a1')),
  '1/240/false/true', 'a student who never came back was away until their time ran out');

-- Not watched -----------------------------------------------------------------------------------
select tests.act_as(:'asha_id');
select id as asha_a3 from public.start_test('00000000-0000-0000-0000-0000000000a3') \gset
select public.enter_test_attempt(:'asha_a3', '10000000-0000-0000-0000-000000000009');
select public.leave_test_attempt(:'asha_a3', '10000000-0000-0000-0000-000000000009');
select tests.check_equal(
  (select coalesce(leaves_allowed::text, 'off') || '/' || leave_count || '/' || coalesce(visit_id::text, 'no visit') || '/' || cardinality(visit_ids) || '/' || (submitted_at is null)
   from public.test_attempts where id = :'asha_a3'),
  'off/0/no visit/0/true', 'nothing is recorded about leaving a test that does not watch it');

-- Someone else's attempt, and visitors.
select tests.check_raises(
  format($$select public.enter_test_attempt(%L, '10000000-0000-0000-0000-000000000009')$$, :'ravi_a2'),
  'mcc:attempt_not_found', 'a student cannot enter another student''s attempt');
select tests.check_raises(
  format($$select public.leave_test_attempt(%L, '10000000-0000-0000-0000-000000000009')$$, :'ravi_a2'),
  'mcc:attempt_not_found', 'a student cannot report a leave on another student''s attempt');
select tests.check_raises(
  format($$update public.test_attempts set leave_count = 0 where id = %L$$, :'asha_a1'),
  'permission denied', 'a student cannot change what was counted');
select tests.act_as_anon();
select tests.check_raises(
  format($$select public.leave_test_attempt(%L, '10000000-0000-0000-0000-000000000009')$$, :'ravi_a2'),
  'permission denied', 'a visitor cannot call the leaving functions');

-- The rule an attempt started under stays with it -----------------------------------------------
select tests.act_as(:'ravi_id');
select id as ravi_a4 from public.start_test('00000000-0000-0000-0000-0000000000a4') \gset
select public.enter_test_attempt(:'ravi_a4', '20000000-0000-0000-0000-000000000004');
select tests.act_as(:'owner_id');
update public.tests set leaves_allowed = 0 where id = '00000000-0000-0000-0000-0000000000a4';
select tests.act_as(:'ravi_id');
select tests.check_equal(
  (select leaves_allowed || '/' || leave_count || '/' || (submitted_at is null)
   from public.leave_test_attempt(:'ravi_a4', '20000000-0000-0000-0000-000000000004')),
  '1/1/true', 'a stricter rule set later does not apply to a test already being taken');
select public.enter_test_attempt(:'ravi_a4', '20000000-0000-0000-0000-000000000005');
-- He left once and carried on: one right (1 mark).
select public.submit_test(:'ravi_a4', jsonb_build_object('00000000-0000-0000-0000-0000000000b5', 1));
-- He takes it again without leaving, and does better: both right (2 marks).
select id as ravi_a4_again from public.retake_test('00000000-0000-0000-0000-0000000000a4') \gset
select tests.check_equal(
  (select leaves_allowed from public.test_attempts where id = :'ravi_a4_again'), 0::smallint,
  'an attempt started after the change takes the new rule');
select public.enter_test_attempt(:'ravi_a4_again', '20000000-0000-0000-0000-000000000006');
select public.submit_test(:'ravi_a4_again', jsonb_build_object(
  '00000000-0000-0000-0000-0000000000b5', 1, '00000000-0000-0000-0000-0000000000b6', 0));

-- An older app: Asha takes the same test and never starts a visit.
select tests.act_as(:'asha_id');
select id as asha_a4 from public.start_test('00000000-0000-0000-0000-0000000000a4') \gset
select public.submit_test(:'asha_a4', jsonb_build_object('00000000-0000-0000-0000-0000000000b5', 1));

-- What staff see ----------------------------------------------------------------------------------
select tests.act_as(:'owner_id');
select tests.check_equal(
  (select string_agg(
     full_name || ':' || score || ':' || leave_count || ':' || ended_for_leaving || ':' || watched || ':' || attempts_with_leaves,
     ', ' order by full_name)
   from public.test_results('00000000-0000-0000-0000-0000000000a1')),
  'Asha Kumari:2:2:true:true:1, Gita Rani:1:2:true:true:1, Meena Devi:0:2:true:true:1, Ravi Kumar:0:1:false:true:1, Sonu Raj:1:1:false:true:1',
  'results flag who left, how often, and whose test was submitted for it');
select tests.check_equal(
  (select string_agg(
     full_name || ':' || score || ':' || leaves_allowed || ':' || leave_count || ':' || watched || ':' || attempts_with_leaves,
     ', ' order by full_name)
   from public.test_results('00000000-0000-0000-0000-0000000000a4')),
  'Asha Kumari:1:0:0:false:0, Ravi Kumar:2:0:0:true:1',
  'an attempt from an older app is not watched; a clean best attempt still shows a leave in another');
select tests.check_equal(
  (select away_seconds from public.test_results('00000000-0000-0000-0000-0000000000a1') where full_name = 'Ravi Kumar'),
  240, 'results count the time away up to the end of the attempt');
select tests.check_equal(
  (select leave_count || '/' || ended_for_leaving || '/' || watched
   from public.test_attempt_summary(:'meena_a1')),
  '2/true/true', 'staff read the same facts on a student''s attempt');

select tests.act_as(:'asha_id');
select tests.check_equal(
  (select count(*) from public.test_results('00000000-0000-0000-0000-0000000000a1')), 0::bigint,
  'a student still reads nobody''s results');

rollback;
