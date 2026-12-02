-- Leaderboards: who sees them, who is on them, and in what order.
begin;

select tests.create_user('owner@test.in', 'Centre Owner') as owner_id \gset
select tests.create_user('nomobile@test.in', 'No Mobile', false) as nomobile_id \gset
select private.bootstrap_owner('owner@test.in');

-- Twelve students: s01 … s12.
create temporary table students (n integer, id uuid) on commit drop;
insert into students
select n, tests.create_user(format('s%s@test.in', lpad(n::text, 2, '0')), format('Student %s', lpad(n::text, 2, '0')))
from generate_series(1, 12) n;
grant select on students to authenticated;

-- A test of 10 one-mark questions, open now, and a second one; a series holding both.
insert into public.tests (id, title, duration_minutes, starts_at, ends_at, is_published, allow_late)
values
  ('00000000-0000-0000-0000-0000000000e1', 'Unit test', 60, now() - interval '3 hours', now() + interval '1 hour', true, true),
  ('00000000-0000-0000-0000-0000000000e2', 'Second test', 60, now() - interval '3 hours', now() + interval '1 hour', true, false),
  ('00000000-0000-0000-0000-0000000000e3', 'Draft test', 60, now() - interval '3 hours', now() + interval '1 hour', false, false);
insert into public.test_questions (id, test_id, position, prompt, options)
select format('00000000-0000-0000-0000-0000000001%s', lpad(q::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-0000000000e1', q - 1, format('Q%s', q), array['Right', 'Wrong']
from generate_series(1, 10) q;
insert into public.test_questions (id, test_id, position, prompt, options)
values ('00000000-0000-0000-0000-000000000201', '00000000-0000-0000-0000-0000000000e2', 0, 'Only', array['Right', 'Wrong']);
insert into public.test_answer_keys (question_id, correct_option)
select id, 0 from public.test_questions;
insert into public.test_series (id, title, is_published)
values ('00000000-0000-0000-0000-0000000000a1', 'Practice series', true);
insert into public.test_series_items (series_id, test_id, position)
values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000e1', 0),
       ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000e2', 1);

-- Student n scores n marks out of 10 in the unit test (s11 and s12 score 10), finishing in
-- (20 - n) minutes; s12 takes 10 minutes, exactly like s10, so the two share a place. Written directly as the database owner: the leaderboard reads
-- finished attempts, however they were made.
insert into public.test_attempts (id, test_id, user_id, started_at, deadline_at, submitted_at)
select format('00000000-0000-0000-0000-0000000003%s', lpad(s.n::text, 2, '0'))::uuid,
       '00000000-0000-0000-0000-0000000000e1', s.id,
       now() - interval '2 hours', now() - interval '1 hour',
       now() - interval '2 hours' + make_interval(mins => case when s.n = 12 then 10 else 20 - s.n end)
from students s;
insert into public.test_answers (attempt_id, question_id, selected_option)
select a.id, q.id, case when q.position < least(s.n, 10) then 0 else 1 end
from students s
join public.test_attempts a on a.user_id = s.id
join public.test_questions q on q.test_id = '00000000-0000-0000-0000-0000000000e1';

-- s01 retook it and scored 9 this time: their best (9) counts.
insert into public.test_attempts (id, test_id, user_id, started_at, deadline_at, submitted_at, attempt_number)
select '00000000-0000-0000-0000-000000000399', '00000000-0000-0000-0000-0000000000e1', id,
       now() - interval '90 minutes', now() - interval '30 minutes', now() - interval '80 minutes', 2
from students where n = 1;
insert into public.test_answers (attempt_id, question_id, selected_option)
select '00000000-0000-0000-0000-000000000399', q.id, case when q.position < 9 then 0 else 1 end
from public.test_questions q where q.test_id = '00000000-0000-0000-0000-0000000000e1';

-- The owner tried it (10 marks): staff are not on leaderboards. s09 is still taking the second
-- test; s10 finished it with full marks.
insert into public.test_attempts (test_id, user_id, started_at, deadline_at, submitted_at)
values ('00000000-0000-0000-0000-0000000000e1', :'owner_id', now() - interval '2 hours', now() - interval '1 hour', now() - interval '110 minutes');
insert into public.test_attempts (test_id, user_id, started_at, deadline_at, submitted_at)
select '00000000-0000-0000-0000-0000000000e2', id, now() - interval '10 minutes', now() + interval '50 minutes', null
from students where n = 9;
insert into public.test_attempts (id, test_id, user_id, started_at, deadline_at, submitted_at)
select '00000000-0000-0000-0000-000000000401', '00000000-0000-0000-0000-0000000000e2', id,
       now() - interval '30 minutes', now() + interval '30 minutes', now() - interval '25 minutes'
from students where n = 10;
insert into public.test_answers (attempt_id, question_id, selected_option)
values ('00000000-0000-0000-0000-000000000401', '00000000-0000-0000-0000-000000000201', 0);

-- A test's leaderboard ---------------------------------------------------------------------------
select tests.act_as((select id from students where n = 3));

select tests.check_equal(
  (select string_agg(place || ':' || full_name || ':' || score, ',' order by place, full_name)
   from public.test_leaderboard('00000000-0000-0000-0000-0000000000e1') where place <= 3),
  '1:Student 11:10,2:Student 10:10,2:Student 12:10',
  'best score first, the faster on a tie, and the same place for the same score and time');
select tests.check_equal(
  (select place || ':' || score from public.test_leaderboard('00000000-0000-0000-0000-0000000000e1')
   where full_name = 'Student 01'),
  '4:9', 'a retake''s best counts (9, not the first attempt''s 1)');
select tests.check_equal(
  (select count(*) from public.test_leaderboard('00000000-0000-0000-0000-0000000000e1') where not is_me),
  10::bigint, 'the top 10 are listed');
select tests.check_equal(
  (select place || '/' || ranked_count || '/' || is_me from public.test_leaderboard('00000000-0000-0000-0000-0000000000e1') where is_me),
  '11/12/true', 'a student outside the top 10 gets their own place too');
select tests.check(
  not exists (select 1 from public.test_leaderboard('00000000-0000-0000-0000-0000000000e1') where full_name = 'Centre Owner'),
  'staff are not on the leaderboard');
select tests.check_equal(
  (select distinct total_marks || '/' || is_final from public.test_leaderboard('00000000-0000-0000-0000-0000000000e1')),
  '10/false', 'the leaderboard says what it is out of, and that it is not final while the test is open');
select tests.check_equal(
  (select count(*) from public.test_leaderboard('00000000-0000-0000-0000-0000000000e3')), 0::bigint,
  'a draft test has no leaderboard for students');

-- A series' leaderboard --------------------------------------------------------------------------
select tests.check_equal(
  (select string_agg(place || ':' || full_name || ':' || score || ':' || tests_done, ',' order by place)
   from public.series_leaderboard('00000000-0000-0000-0000-0000000000a1') where place <= 2),
  '1:Student 10:11:2,2:Student 11:10:1',
  'a series adds up each student''s best scores; a test still being taken does not count yet');
select tests.check_equal(
  (select distinct total_marks || '/' || test_count from public.series_leaderboard('00000000-0000-0000-0000-0000000000a1')),
  '11/2', 'a series'' leaderboard is out of the marks of all its tests');

-- Who may look -----------------------------------------------------------------------------------
select tests.act_as(:'nomobile_id');
select tests.check_equal(
  (select count(*) from public.test_leaderboard('00000000-0000-0000-0000-0000000000e1')), 0::bigint,
  'a student without a mobile number sees no leaderboard');

select tests.act_as_anon();
select tests.check_raises(
  $$select * from public.test_leaderboard('00000000-0000-0000-0000-0000000000e1')$$,
  'permission denied', 'a visitor who has not signed in cannot read a leaderboard');
select tests.check_raises(
  $$select * from public.series_leaderboard('00000000-0000-0000-0000-0000000000a1')$$,
  'permission denied', 'nor a series leaderboard');

rollback;
