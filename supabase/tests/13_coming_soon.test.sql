-- Coming soon: a published course marked coming soon shows its card to everyone, but what it
-- holds stays hidden from students and visitors until the mark is taken off. Staff see it all.
begin;

select tests.create_user('owner@test.in') as owner_id \gset
select tests.create_user('asha@test.in') as asha_id \gset
select private.bootstrap_owner('owner@test.in');

insert into public.courses (id, title, is_published, coming_soon)
values ('00000000-0000-0000-0000-0000000000c1', 'Basic Computer', true, false),
       ('00000000-0000-0000-0000-0000000000c2', 'Python', true, true),
       ('00000000-0000-0000-0000-0000000000c3', 'ADCA', true, false),
       ('00000000-0000-0000-0000-0000000000c4', 'DCA', true, true);
insert into public.sections (id, title)
values ('00000000-0000-0000-0000-0000000000a1', 'Computer basics'),
       ('00000000-0000-0000-0000-0000000000a2', 'Python basics'),
       ('00000000-0000-0000-0000-0000000000a4', 'DCA unit');
insert into public.lessons (id, kind, title, youtube_video_id, duration_seconds)
values ('00000000-0000-0000-0000-0000000000b1', 'video', 'What is a computer', 'aaaaaaaaaaa', 300),
       ('00000000-0000-0000-0000-0000000000b2', 'video', 'Hello, Python', 'bbbbbbbbbbb', 200),
       ('00000000-0000-0000-0000-0000000000b4', 'video', 'DCA lesson', 'ddddddddddd', 100);
insert into public.course_items (course_id, section_id, position)
values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1', 0),
       ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000a2', 0),
       ('00000000-0000-0000-0000-0000000000c4', '00000000-0000-0000-0000-0000000000a4', 0);
insert into public.course_items (course_id, child_course_id, position)
values ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000c4', 0);
insert into public.section_items (section_id, lesson_id, position)
values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1', 0),
       ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000b2', 0),
       ('00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-0000000000b4', 0);

-- Before sign-in --------------------------------------------------------------------------------
select tests.act_as_anon();
select tests.check(
  exists (select 1 from public.courses
          where id = '00000000-0000-0000-0000-0000000000c2' and coming_soon),
  'a visitor sees the card of a course that is coming soon, with its mark');
select tests.check_equal(
  (select count(*) from public.public_course_tree('00000000-0000-0000-0000-0000000000c2')),
  0::bigint, 'a visitor sees no outline of a course that is coming soon');
select tests.check_equal(
  (select count(*) from public.public_course_tree('00000000-0000-0000-0000-0000000000c1'))
    > 0, true, 'an open course still shows its outline');
select tests.check_equal((select courses from public.public_site_stats()), 2,
  'the website counts open courses only');

-- A student -------------------------------------------------------------------------------------
select tests.act_as(:'asha_id');
select tests.check_equal(
  (select count(*) from public.courses where coming_soon), 2::bigint,
  'a student sees the cards of courses coming soon');
select tests.check_equal(
  (select count(*) from public.course_tree('00000000-0000-0000-0000-0000000000c2')), 0::bigint,
  'a student cannot see what a course coming soon holds');
select tests.check(
  not exists (select 1 from public.lessons where id = '00000000-0000-0000-0000-0000000000b2'),
  'a student cannot open a video that is only in a course coming soon');
select tests.check_raises(
  $$select public.record_lesson_progress('00000000-0000-0000-0000-0000000000b2')$$,
  'mcc:lesson_not_found', 'a video in a course coming soon is not recorded');
select tests.check(
  exists (select 1 from public.lessons where id = '00000000-0000-0000-0000-0000000000b4'),
  'a course coming soon inside an open course opens with it');
select tests.check_equal(
  (select videos from public.student_course_progress(auth.uid())
   where course_id = '00000000-0000-0000-0000-0000000000c2'), 0,
  'the course card of a course coming soon counts no videos');

-- Staff ------------------------------------------------------------------------------------------
select tests.act_as(:'owner_id');
select tests.check_equal(
  (select count(*) from public.course_tree('00000000-0000-0000-0000-0000000000c2')), 2::bigint,
  'staff see what a course coming soon holds, to fill it in');
update public.courses set coming_soon = false where id = '00000000-0000-0000-0000-0000000000c2';

select tests.act_as(:'asha_id');
select tests.check(
  exists (select 1 from public.lessons where id = '00000000-0000-0000-0000-0000000000b2'),
  'switching Coming soon off opens the course to students');

rollback;
