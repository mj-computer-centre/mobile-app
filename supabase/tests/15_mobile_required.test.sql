-- A student needs their mobile number: without it there are no lessons and no tests.
begin;

select tests.create_user('owner@test.in', 'Centre Owner', false) as owner_id \gset
select tests.create_user('asha@test.in', 'Asha Kumari') as asha_id \gset
select tests.create_user('ravi@test.in', 'Ravi Kumar', false) as ravi_id \gset
select private.bootstrap_owner('owner@test.in');

-- Fixtures: a published course with a video and its notes, and an open test.
insert into public.courses (id, title, is_published)
values ('00000000-0000-0000-0000-0000000000c1', 'ADCA', true);
insert into public.lessons (id, kind, title, pdf_path)
values ('00000000-0000-0000-0000-0000000000f1', 'pdf', 'Mail merge notes', 'f1.pdf');
insert into public.lessons (id, kind, title, youtube_video_id, notes_lesson_id)
values ('00000000-0000-0000-0000-0000000000b1', 'video', 'Mail merge', 'dQw4w9WgXcQ',
        '00000000-0000-0000-0000-0000000000f1');
insert into public.course_items (course_id, lesson_id, position)
values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b1', 0);
insert into public.tests (id, title, duration_minutes, starts_at, ends_at, is_published)
values ('00000000-0000-0000-0000-0000000000e1', 'Live test', 30,
        now() - interval '1 hour', now() + interval '1 hour', true);
insert into public.test_questions (id, test_id, position, prompt, options, marks)
values ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000e1', 0,
        'Full form of CPU?', array['Central Program Unit', 'Central Processing Unit'], 1);
insert into public.test_answer_keys (question_id, correct_option, explanation)
values ('00000000-0000-0000-0000-0000000000d1', 1, '');

-- A student who signed in and stopped at the form ---------------------------------------------
select tests.act_as(:'ravi_id');

select tests.check_equal((select count(*) from public.lessons), 0::bigint,
  'a student without a mobile number sees no lessons');
select tests.check_equal(
  (select count(*) from public.course_tree('00000000-0000-0000-0000-0000000000c1')
   where item_type = 'lesson'),
  0::bigint, 'a student without a mobile number gets a course without its videos');
select tests.check_equal((select count(*) from public.courses), 1::bigint,
  'a student without a mobile number still sees the published course, as a visitor does');
select tests.check_raises(
  $$select public.start_test('00000000-0000-0000-0000-0000000000e1')$$,
  'mcc:mobile_required', 'a student without a mobile number cannot start a test');

select tests.check_raises(
  format($$update public.profiles set profile_completed_at = now() where id = %L$$, :'ravi_id'),
  'profiles_completed_has_phone', 'the form cannot be marked done without a mobile number');

-- The form saved, as the app saves it: name, number and the time, in one update.
select tests.check_equal(
  tests.rows_affected(format(
    $$update public.profiles
      set full_name = 'Ravi Kumar', phone = '9876543210', profile_completed_at = now()
      where id = %L$$, :'ravi_id')),
  1, 'a student completes the form with a mobile number');

select tests.check_equal((select count(*) from public.lessons), 2::bigint,
  'with a mobile number the student sees the video and its notes');
select tests.check_equal(
  (select count(*) from public.course_tree('00000000-0000-0000-0000-0000000000c1')
   where item_type = 'lesson'),
  1::bigint, 'with a mobile number the course shows its video');
select tests.check(
  (select (public.start_test('00000000-0000-0000-0000-0000000000e1')).id is not null),
  'with a mobile number the student can start a test');

select tests.check_raises(
  format($$update public.profiles set phone = null where id = %L$$, :'ravi_id'),
  'profiles_completed_has_phone', 'a student cannot remove their mobile number afterwards');

-- Everyone else is as before -------------------------------------------------------------------
select tests.act_as(:'asha_id');
select tests.check_equal((select count(*) from public.lessons), 2::bigint,
  'a student who filled in the form sees lessons');

select tests.act_as(:'owner_id');
select tests.check_equal((select count(*) from public.lessons), 2::bigint,
  'staff never fill in the form and still see every lesson');
select tests.check(
  (select (public.start_test('00000000-0000-0000-0000-0000000000e1')).id is not null),
  'staff can try a test without a mobile number');

select tests.act_as_anon();
select tests.check_equal(
  (select count(*) from public.public_course_tree('00000000-0000-0000-0000-0000000000c1')
   where item_type = 'lesson'),
  1::bigint, 'a visitor still sees the course outline on the website');

rollback;
