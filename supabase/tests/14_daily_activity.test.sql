-- Day-by-day activity: watching adds the seconds actually played to today's line (a jump ahead
-- does not count), opening the app is counted per day, a student reads only their own days,
-- staff read everyone's, and staff themselves are not in the students' report.
begin;

select tests.create_user('owner@test.in') as owner_id \gset
select tests.create_user('asha@test.in') as asha_id \gset
select tests.create_user('ravi@test.in') as ravi_id \gset
select private.bootstrap_owner('owner@test.in');

insert into public.courses (id, title, is_published)
values ('00000000-0000-0000-0000-0000000000c1', 'Basic Computer', true);
insert into public.sections (id, title)
values ('00000000-0000-0000-0000-0000000000a1', 'Computer basics');
insert into public.course_items (course_id, section_id, position)
values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1', 0);
insert into public.lessons (id, kind, title, pdf_path)
values ('00000000-0000-0000-0000-0000000000f1', 'pdf', 'Basics notes', 'f1.pdf');
insert into public.lessons (id, kind, title, youtube_video_id, duration_seconds)
values ('00000000-0000-0000-0000-0000000000b1', 'video', 'What is a computer', 'aaaaaaaaaaa', 600);
insert into public.section_items (section_id, lesson_id, position)
values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1', 0),
       ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000f1', 1);

-- Before sign-in ----------------------------------------------------------------------------------
select tests.act_as_anon();
select tests.check_raises($$select public.record_app_open()$$, 'permission denied',
  'a visitor records no app opens');
select tests.check_raises($$select count(*) from public.lesson_activity_days$$,
  'permission denied', 'a visitor reads no activity');
select tests.check_raises($$select count(*) from public.student_daily_activity$$,
  'permission denied', 'a visitor reads no daily report');

-- A student watches ------------------------------------------------------------------------------
-- Inside one transaction no time passes, so up to 10 seconds of movement counts as played.
select tests.act_as(:'asha_id');
select public.record_lesson_progress('00000000-0000-0000-0000-0000000000b1',
  '00000000-0000-0000-0000-0000000000c1', 0, 600);
select public.record_lesson_progress('00000000-0000-0000-0000-0000000000b1',
  '00000000-0000-0000-0000-0000000000c1', 8, 600);
select public.record_lesson_progress('00000000-0000-0000-0000-0000000000b1',
  '00000000-0000-0000-0000-0000000000c1', 200, 600);
select public.record_lesson_progress('00000000-0000-0000-0000-0000000000b1',
  '00000000-0000-0000-0000-0000000000c1', 205, 600);
select tests.check_equal(
  (select seconds_watched from public.lesson_activity_days
   where lesson_id = '00000000-0000-0000-0000-0000000000b1'),
  13, 'seconds played are counted; a jump ahead is not');
select tests.check_equal(
  (select day from public.lesson_activity_days
   where lesson_id = '00000000-0000-0000-0000-0000000000b1'),
  (now() at time zone 'Asia/Kolkata')::date, 'the day is India''s day');

-- A minute later, a minute of video counts.
select tests.act_as_superuser();
update public.lesson_progress set last_opened_at = now() - interval '60 seconds'
where user_id = :'asha_id';
select tests.act_as(:'asha_id');
select public.record_lesson_progress('00000000-0000-0000-0000-0000000000b1',
  '00000000-0000-0000-0000-0000000000c1', 265, 600);
select tests.check_equal(
  (select seconds_watched from public.lesson_activity_days
   where lesson_id = '00000000-0000-0000-0000-0000000000b1'),
  73, 'a minute of watching over a minute counts in full');

select public.record_lesson_progress('00000000-0000-0000-0000-0000000000f1',
  '00000000-0000-0000-0000-0000000000c1');
select public.record_app_open();
select public.record_app_open('android');
select public.record_app_open('web');
select tests.check_equal(
  (select opens || '/' || on_android || '/' || on_web from public.app_open_days),
  '3/true/true', 'app opens are counted per day, on the phone and on the website');
select tests.check_equal(
  (select app_opens || '/' || seconds_watched || '/' || videos || '/' || pdfs || '/' || tests
   from public.student_daily_activity),
  '3/73/1/1/0', 'the daily report adds up the day');

select tests.check_raises(
  $$insert into public.app_open_days (user_id, day) values (auth.uid(), current_date - 1)$$,
  'permission denied', 'a student cannot add days by hand');
select tests.check_raises(
  $$update public.lesson_activity_days set seconds_watched = 9999$$,
  'permission denied', 'a student cannot change their watched time');

select tests.act_as(:'ravi_id');
select public.record_app_open();
select tests.check_equal((select count(*) from public.app_open_days), 1::bigint,
  'a student sees only their own days');
select tests.check_equal((select count(*) from public.student_daily_activity), 1::bigint,
  'a student sees only their own line of the daily report');
select tests.check_equal((select count(*) from public.lesson_activity_days), 0::bigint,
  'a student cannot see what others watched');

-- Staff ------------------------------------------------------------------------------------------
select tests.act_as(:'owner_id');
select public.record_app_open('web');
select tests.check_equal((select count(*) from public.app_open_days), 3::bigint,
  'staff see everyone''s days');
select tests.check_equal(
  (select count(*) from public.student_daily_activity), 2::bigint,
  'staff are not in the students'' daily report');

-- Deleting an account deletes its days ----------------------------------------------------------
select tests.act_as_superuser();
delete from auth.users where id = :'asha_id';
select tests.check_equal(
  (select count(*) from public.lesson_activity_days where user_id = :'asha_id')
  + (select count(*) from public.app_open_days where user_id = :'asha_id'), 0::bigint,
  'a deleted account leaves no activity behind');

rollback;
