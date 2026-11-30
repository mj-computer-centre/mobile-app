-- Progress: a student records their own (through record_lesson_progress only), reads only their
-- own, and staff see everyone's on the Students page.
begin;

select tests.create_user('owner@test.in') as owner_id \gset
select tests.create_user('asha@test.in') as asha_id \gset
select tests.create_user('ravi@test.in') as ravi_id \gset
select private.bootstrap_owner('owner@test.in');

insert into public.courses (id, title, is_published)
values ('00000000-0000-0000-0000-0000000000c1', 'Basic Computer', true),
       ('00000000-0000-0000-0000-0000000000c2', 'Tally (draft)', false);
insert into public.sections (id, title)
values ('00000000-0000-0000-0000-0000000000a1', 'Computer basics');
insert into public.course_items (course_id, section_id, position)
values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1', 0);
insert into public.lessons (id, kind, title, pdf_path)
values ('00000000-0000-0000-0000-0000000000f1', 'pdf', 'Basics notes', 'f1.pdf');
insert into public.lessons (id, kind, title, youtube_video_id, duration_seconds)
values ('00000000-0000-0000-0000-0000000000b1', 'video', 'What is a computer', 'aaaaaaaaaaa', 300),
       ('00000000-0000-0000-0000-0000000000b2', 'video', 'Vouchers', 'bbbbbbbbbbb', 200);
insert into public.section_items (section_id, lesson_id, position)
values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1', 0),
       ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000f1', 1);
insert into public.course_items (course_id, lesson_id, position)
values ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000b2', 0);

-- Before sign-in -------------------------------------------------------------------------------
select tests.act_as_anon();
select tests.check_raises(
  $$select public.record_lesson_progress('00000000-0000-0000-0000-0000000000b1')$$,
  'permission denied', 'a visitor records nothing');
select tests.check_raises($$select count(*) from public.lesson_progress$$, 'permission denied',
  'a visitor reads no progress');

-- A student --------------------------------------------------------------------------------------
select tests.act_as(:'asha_id');
select public.record_lesson_progress('00000000-0000-0000-0000-0000000000b1',
  '00000000-0000-0000-0000-0000000000c1', 60, 300);
select tests.check_equal(
  (select position_seconds || '/' || duration_seconds || '/' || (completed_at is null)::text
   from public.lesson_progress where lesson_id = '00000000-0000-0000-0000-0000000000b1'),
  '60/300/true', 'a minute into a video is kept, not yet watched');

select public.record_lesson_progress('00000000-0000-0000-0000-0000000000b1',
  '00000000-0000-0000-0000-0000000000c1', 275, 300);
select tests.check(
  (select completed_at is not null from public.lesson_progress
   where lesson_id = '00000000-0000-0000-0000-0000000000b1'),
  'nine tenths of a video counts as watched');

select public.record_lesson_progress('00000000-0000-0000-0000-0000000000b1', null, 12, 300);
select tests.check_equal(
  (select position_seconds || '/' || (completed_at is not null)::text || '/' || (course_id is not null)::text
   from public.lesson_progress where lesson_id = '00000000-0000-0000-0000-0000000000b1'),
  '12/true/true', 'watching again moves the place but keeps it watched and keeps its course');

select public.record_lesson_progress('00000000-0000-0000-0000-0000000000b1', null, 900, 300);
select tests.check_equal(
  (select position_seconds from public.lesson_progress
   where lesson_id = '00000000-0000-0000-0000-0000000000b1'),
  300, 'a place past the end is kept at the end');

select public.record_lesson_progress('00000000-0000-0000-0000-0000000000f1',
  '00000000-0000-0000-0000-0000000000c1');
select tests.check(
  (select completed_at is not null from public.lesson_progress
   where lesson_id = '00000000-0000-0000-0000-0000000000f1'),
  'opening a PDF counts as studied');

select tests.check_raises(
  $$select public.record_lesson_progress('00000000-0000-0000-0000-0000000000b2')$$,
  'mcc:lesson_not_found', 'a lesson the student cannot open is not recorded');
select tests.check_raises(
  $$insert into public.lesson_progress (user_id, lesson_id) values (auth.uid(), '00000000-0000-0000-0000-0000000000b2')$$,
  'permission denied', 'progress is written only through the function');
select tests.check_raises($$update public.lesson_progress set completed_at = now()$$,
  'permission denied', 'a student cannot mark things done by hand');

select tests.check_equal(
  (select videos || '/' || videos_watched || '/' || videos_progress
   from public.student_course_progress(auth.uid())
   where course_id = '00000000-0000-0000-0000-0000000000c1'),
  '1/1/1', 'a student reads their own progress in each course, for the course cards');
select tests.check_raises(
  format('select * from public.student_course_progress(%L)', :'ravi_id'),
  'mcc:staff_only', 'a student cannot read another student''s per-course report');

select tests.act_as(:'ravi_id');
select public.record_lesson_progress('00000000-0000-0000-0000-0000000000b1',
  '00000000-0000-0000-0000-0000000000c2', 30, 300);
select tests.check_equal((select count(*) from public.lesson_progress), 1::bigint,
  'a student sees only their own progress');
select tests.check(
  (select course_id is null from public.lesson_progress),
  'a draft course is not kept as where a lesson was opened');
select tests.check_equal((select count(*) from public.student_progress), 1::bigint,
  'a student sees only their own line of the report');

-- Staff ------------------------------------------------------------------------------------------
select tests.act_as(:'owner_id');
select tests.check_equal((select count(*) from public.lesson_progress), 3::bigint,
  'staff see everyone''s progress');
select tests.check_equal(
  (select videos_started || '/' || videos_watched || '/' || pdfs_opened || '/' || courses_opened
   from public.student_progress where id = :'asha_id'),
  '1/1/1/1', 'the report counts a student''s videos, PDFs and courses');
select tests.check(
  (select last_active_at is not null from public.student_progress where id = :'asha_id'),
  'the report says when a student was last active');
select tests.check(
  not exists (select 1 from public.student_progress where id = :'owner_id'),
  'staff are not listed as students');
select tests.check_equal(
  (select videos || '/' || videos_watched || '/' || pdfs || '/' || pdfs_opened
   from public.student_course_progress(:'asha_id') where course_id = '00000000-0000-0000-0000-0000000000c1'),
  '1/1/1/1', 'per course: one video watched of one, one PDF opened of one');
select tests.check_equal(
  (select count(*) from public.student_course_progress(:'asha_id')), 1::bigint,
  'per course: published courses only');

-- Part of a video moves the course's bar: Asha is half-way into a second video of the course.
select tests.act_as_superuser();
insert into public.lessons (id, kind, title, youtube_video_id, duration_seconds)
values ('00000000-0000-0000-0000-0000000000b3', 'video', 'Keyboard', 'ccccccccccc', 400);
insert into public.section_items (section_id, lesson_id, position)
values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b3', 2);
select tests.act_as(:'asha_id');
select public.record_lesson_progress('00000000-0000-0000-0000-0000000000b3',
  '00000000-0000-0000-0000-0000000000c1', 200, 400);
select tests.check_equal(
  (select videos || '/' || videos_watched || '/' || videos_progress
   from public.student_course_progress(auth.uid())
   where course_id = '00000000-0000-0000-0000-0000000000c1'),
  '2/1/1.5', 'a video watched half-way counts as half a video');

-- Deleting an account deletes its progress --------------------------------------------------------
select tests.act_as_superuser();
delete from auth.users where id = :'ravi_id';
select tests.check_equal(
  (select count(*) from public.lesson_progress where user_id = :'ravi_id'), 0::bigint,
  'a deleted account leaves no progress behind');

rollback;
