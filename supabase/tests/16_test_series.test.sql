-- Test series: who sees which series and tests, and how staff change what a series holds.
begin;

select tests.create_user('owner@test.in', 'Centre Owner') as owner_id \gset
select tests.create_user('asha@test.in', 'Asha Kumari') as asha_id \gset
select private.bootstrap_owner('owner@test.in');

insert into public.tests (id, title, duration_minutes, starts_at, ends_at, is_published)
values
  ('00000000-0000-0000-0000-0000000000e1', 'Practice 1', 30, now() - interval '1 hour', now() + interval '1 hour', true),
  ('00000000-0000-0000-0000-0000000000e2', 'Practice 2', 30, now() + interval '1 day', now() + interval '2 days', true),
  ('00000000-0000-0000-0000-0000000000e3', 'Practice 3 (draft)', 30, now() - interval '1 hour', now() + interval '1 hour', false),
  ('00000000-0000-0000-0000-0000000000e4', 'Shared test', 30, now() - interval '1 hour', now() + interval '1 hour', true);
insert into public.test_questions (id, test_id, position, prompt, options)
values ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000e4', 0,
        'Shortcut for copy?', array['Ctrl+C', 'Ctrl+V']);
insert into public.test_answer_keys (question_id, correct_option) values ('00000000-0000-0000-0000-0000000000d1', 0);

-- Staff build two series -------------------------------------------------------------------------
select tests.act_as(:'owner_id');

insert into public.test_series (id, title, description, is_published)
values ('00000000-0000-0000-0000-0000000000a1', 'ADCA practice series', 'Ten tests before the exam', true);
insert into public.test_series (id, title, is_published)
values ('00000000-0000-0000-0000-0000000000a2', 'DCA series (draft)', false);
select tests.check_equal(
  (select array_agg(position order by position) from public.test_series), array[0, 1],
  'a new series goes to the end of the list');

select public.add_tests_to_series('00000000-0000-0000-0000-0000000000a1', array[
  '00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e2',
  '00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-0000000000e4']::uuid[]);
select public.add_tests_to_series('00000000-0000-0000-0000-0000000000a2',
  array['00000000-0000-0000-0000-0000000000e4']::uuid[]);
select tests.check_equal(
  (select array_agg(position order by position) from public.test_series_items
   where series_id = '00000000-0000-0000-0000-0000000000a1'),
  array[0, 1, 2, 3], 'tests are added to a series in the order given');

select public.add_tests_to_series('00000000-0000-0000-0000-0000000000a1',
  array['00000000-0000-0000-0000-0000000000e1']::uuid[]);
select tests.check_equal(
  (select count(*) from public.test_series_items where series_id = '00000000-0000-0000-0000-0000000000a1'),
  4::bigint, 'adding a test that is already in the series changes nothing');
select tests.check_equal(
  (select count(*) from public.test_series_items where test_id = '00000000-0000-0000-0000-0000000000e4'),
  2::bigint, 'one test can be in two series');

select tests.check_raises(
  $$select public.add_tests_to_series('00000000-0000-0000-0000-0000000000a1',
      array['00000000-0000-0000-0000-0000000000ff']::uuid[])$$,
  'mcc:test_not_found', 'a test that does not exist cannot be added');
select tests.check_raises(
  $$select public.add_tests_to_series('00000000-0000-0000-0000-0000000000ff',
      array['00000000-0000-0000-0000-0000000000e1']::uuid[])$$,
  'mcc:series_not_found', 'tests cannot be added to a series that does not exist');

select public.reorder_series_tests('00000000-0000-0000-0000-0000000000a1', array[
  '00000000-0000-0000-0000-0000000000e4', '00000000-0000-0000-0000-0000000000e1',
  '00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000e3']::uuid[]);
select tests.check_equal(
  (select test_id from public.test_series_items
   where series_id = '00000000-0000-0000-0000-0000000000a1' and position = 0),
  '00000000-0000-0000-0000-0000000000e4'::uuid, 'staff reorder the tests in a series');
select tests.check_raises(
  $$select public.reorder_series_tests('00000000-0000-0000-0000-0000000000a1',
      array['00000000-0000-0000-0000-0000000000e1']::uuid[])$$,
  'mcc:order_mismatch', 'a reorder must list every test in the series');

select public.reorder_test_series(array[
  '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1']::uuid[]);
select tests.check_equal(
  (select position from public.test_series where id = '00000000-0000-0000-0000-0000000000a2'),
  0, 'staff reorder the series');

-- A student ------------------------------------------------------------------------------------
select tests.act_as(:'asha_id');

select tests.check_equal((select count(*) from public.test_series), 1::bigint,
  'a student sees published series only');
select tests.check_equal(
  (select count(*) from public.test_series_items), 3::bigint,
  'a student sees only the published tests of a published series');
select tests.check_raises(
  $$insert into public.test_series (title) values ('Mine')$$,
  'row-level security', 'a student cannot create a series');
select tests.check_equal(
  tests.rows_affected($$update public.test_series set title = 'Changed'$$), 0,
  'a student cannot rename a series');
select tests.check_raises(
  $$insert into public.test_series_items (series_id, test_id, position)
    values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000e3', 9)$$,
  'permission denied', 'a student cannot put a test into a series');
select tests.check_raises(
  $$select public.add_tests_to_series('00000000-0000-0000-0000-0000000000a1',
      array['00000000-0000-0000-0000-0000000000e3']::uuid[])$$,
  'mcc:staff_only', 'only staff add tests to a series');
select tests.check_raises(
  $$select public.remove_test_from_series('00000000-0000-0000-0000-0000000000a1',
      '00000000-0000-0000-0000-0000000000e1')$$,
  'mcc:staff_only', 'only staff take tests out of a series');

-- A test in a series is still an ordinary test: one attempt, wherever it is opened from.
select public.start_test('00000000-0000-0000-0000-0000000000e4');
select tests.check_equal((select count(*) from public.test_attempts), 1::bigint,
  'a test in two series is taken once');

-- Taking tests out, deleting ------------------------------------------------------------------
select tests.act_as(:'owner_id');

select public.remove_test_from_series('00000000-0000-0000-0000-0000000000a1',
  '00000000-0000-0000-0000-0000000000e1');
select tests.check_equal(
  (select array_agg(position order by position) from public.test_series_items
   where series_id = '00000000-0000-0000-0000-0000000000a1'),
  array[0, 1, 2], 'taking a test out closes the gap');
select tests.check(
  exists (select 1 from public.tests where id = '00000000-0000-0000-0000-0000000000e1'),
  'taking a test out of a series keeps the test');

delete from public.test_series where id = '00000000-0000-0000-0000-0000000000a2';
select tests.check_equal(
  (select count(*) from public.test_series_items where series_id = '00000000-0000-0000-0000-0000000000a2'),
  0::bigint, 'deleting a series removes its list');
select tests.check(
  exists (select 1 from public.tests where id = '00000000-0000-0000-0000-0000000000e4'),
  'deleting a series keeps its tests');

delete from public.tests where id = '00000000-0000-0000-0000-0000000000e2';
select tests.check_equal(
  (select count(*) from public.test_series_items where series_id = '00000000-0000-0000-0000-0000000000a1'),
  2::bigint, 'deleting a test takes it out of its series');

rollback;
