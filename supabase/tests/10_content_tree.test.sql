-- The content tree: courses inside courses, units, lessons and chapters, with videos, notes and
-- tests at any level; who may build it, who may see it, and the older tables kept in step.
begin;

select tests.create_user('owner@test.in') as owner_id \gset
select tests.create_user('asha@test.in') as asha_id \gset
select private.bootstrap_owner('owner@test.in');

-- ADCA (published) = DCA (a draft on its own) + DDTP (published).
insert into public.courses (id, title, is_published)
values ('00000000-0000-0000-0000-0000000000c1', 'ADCA', true),
       ('00000000-0000-0000-0000-0000000000c2', 'DCA', false),
       ('00000000-0000-0000-0000-0000000000c3', 'DDTP', true),
       ('00000000-0000-0000-0000-0000000000c4', 'Spare', false);
insert into public.sections (id, title, level)
values ('00000000-0000-0000-0000-0000000000a1', 'Fundamentals', 'unit'),
       ('00000000-0000-0000-0000-0000000000a2', 'Basics', 'lesson'),
       ('00000000-0000-0000-0000-0000000000a3', 'Parts of a computer', 'chapter'),
       ('00000000-0000-0000-0000-0000000000a4', 'Photoshop', 'unit'),
       ('00000000-0000-0000-0000-0000000000a5', 'Unused', 'unit');
insert into public.lessons (id, kind, title, pdf_path)
values ('00000000-0000-0000-0000-0000000000f1', 'pdf', 'Parts notes', 'f1.pdf'),
       ('00000000-0000-0000-0000-0000000000f2', 'pdf', 'Basics video notes', 'f2.pdf');
insert into public.lessons (id, kind, title, youtube_video_id, notes_lesson_id)
values ('00000000-0000-0000-0000-0000000000b1', 'video', 'CPU', 'aaaaaaaaaa1', null),
       ('00000000-0000-0000-0000-0000000000b2', 'video', 'Booting', 'aaaaaaaaaa2', '00000000-0000-0000-0000-0000000000f2'),
       ('00000000-0000-0000-0000-0000000000b3', 'video', 'Layers', 'aaaaaaaaaa3', null),
       ('00000000-0000-0000-0000-0000000000b4', 'video', 'Hidden', 'aaaaaaaaaa4', null);
insert into public.tests (id, title, duration_minutes, starts_at, ends_at, is_published)
values ('00000000-0000-0000-0000-0000000000e1', 'Final test', 30, now(), now() + interval '1 day', true),
       ('00000000-0000-0000-0000-0000000000e2', 'Draft test', 30, now(), now() + interval '1 day', false);

-- Only staff build ---------------------------------------------------------------------------------
select tests.act_as(:'asha_id');
select tests.check_raises(
  $$select public.add_content('course', '00000000-0000-0000-0000-0000000000c1', 'course', array['00000000-0000-0000-0000-0000000000c2']::uuid[])$$,
  'mcc:staff_only', 'a student cannot add to a course');

select tests.act_as(:'owner_id');
select public.add_content('course', '00000000-0000-0000-0000-0000000000c1', 'course',
  array['00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000c3']::uuid[]);
select public.add_content('course', '00000000-0000-0000-0000-0000000000c2', 'section',
  array['00000000-0000-0000-0000-0000000000a1']::uuid[]);
select public.add_content('section', '00000000-0000-0000-0000-0000000000a1', 'section',
  array['00000000-0000-0000-0000-0000000000a2']::uuid[]);
select public.add_content('section', '00000000-0000-0000-0000-0000000000a2', 'section',
  array['00000000-0000-0000-0000-0000000000a3']::uuid[]);
select public.add_content('section', '00000000-0000-0000-0000-0000000000a3', 'lesson',
  array['00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f1']::uuid[]);
select public.add_content('section', '00000000-0000-0000-0000-0000000000a2', 'lesson',
  array['00000000-0000-0000-0000-0000000000b2']::uuid[]);
select public.add_content('course', '00000000-0000-0000-0000-0000000000c3', 'section',
  array['00000000-0000-0000-0000-0000000000a4']::uuid[]);
select public.add_content('section', '00000000-0000-0000-0000-0000000000a4', 'lesson',
  array['00000000-0000-0000-0000-0000000000b3']::uuid[]);
select public.add_content('course', '00000000-0000-0000-0000-0000000000c1', 'test',
  array['00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e2']::uuid[]);

select tests.check_equal(
  public.add_content('section', '00000000-0000-0000-0000-0000000000a3', 'lesson',
    array['00000000-0000-0000-0000-0000000000b1']::uuid[]),
  0, 'adding something already there changes nothing');
select tests.check_equal(
  (select string_agg(position::text, ',' order by position) from public.course_items
     where course_id = '00000000-0000-0000-0000-0000000000c1'),
  '0,1,2,3', 'courses, groups and tests share one run of positions');

-- The rules ------------------------------------------------------------------------------------
select tests.check_raises(
  $$select public.add_content('section', '00000000-0000-0000-0000-0000000000a3', 'section', array['00000000-0000-0000-0000-0000000000a1']::uuid[])$$,
  'mcc:level_not_allowed', 'a chapter cannot hold a unit');
select tests.check_raises(
  $$select public.add_content('section', '00000000-0000-0000-0000-0000000000a1', 'section', array['00000000-0000-0000-0000-0000000000a4']::uuid[])$$,
  'mcc:level_not_allowed', 'a unit cannot hold another unit');
select tests.check_raises(
  $$select public.add_content('section', '00000000-0000-0000-0000-0000000000a1', 'course', array['00000000-0000-0000-0000-0000000000c4']::uuid[])$$,
  'mcc:level_not_allowed', 'only a course can hold a course');
select tests.check_raises(
  $$select public.add_content('course', '00000000-0000-0000-0000-0000000000c2', 'course', array['00000000-0000-0000-0000-0000000000c1']::uuid[])$$,
  'mcc:content_loop', 'a course cannot hold a course that already holds it');
select tests.check_raises(
  $$select public.add_content('course', '00000000-0000-0000-0000-0000000000c1', 'course', array['00000000-0000-0000-0000-0000000000c1']::uuid[])$$,
  'mcc:content_loop', 'a course cannot hold itself');
select tests.check_raises(
  $$update public.sections set level = 'chapter' where id = '00000000-0000-0000-0000-0000000000a2'$$,
  'mcc:level_conflict', 'a lesson holding a chapter cannot become a chapter');
select tests.check_raises(
  $$update public.sections set level = 'unit' where id = '00000000-0000-0000-0000-0000000000a3'$$,
  'mcc:level_conflict', 'a chapter inside a lesson cannot become a unit');
select tests.check_equal(
  tests.rows_affected($$update public.sections set level = 'lesson' where id = '00000000-0000-0000-0000-0000000000a5'$$),
  1, 'a group used nowhere can change level');

-- What a student sees ------------------------------------------------------------------------
select tests.act_as(:'asha_id');
select tests.check_equal((select count(*) from public.courses), 3::bigint,
  'a student sees published courses and a draft course inside a published one');
select tests.check(
  not exists (select 1 from public.courses where id = '00000000-0000-0000-0000-0000000000c4'),
  'a draft course in no published course stays hidden');
select tests.check_equal((select count(*) from public.sections), 4::bigint,
  'a student sees every group reachable from a published course, at any depth');
select tests.check(
  exists (select 1 from public.lessons where id = '00000000-0000-0000-0000-0000000000f2'),
  'a student sees the notes attached to a video deep in the tree');
select tests.check(
  not exists (select 1 from public.lessons where id = '00000000-0000-0000-0000-0000000000b4'),
  'a student cannot see a video placed nowhere');

select tests.check_equal(
  (select count(*) from public.course_tree('00000000-0000-0000-0000-0000000000c1')),
  11::bigint, 'the tree has every place at every depth, without the draft test');
select tests.check_equal(
  (select depth from public.course_tree('00000000-0000-0000-0000-0000000000c1') where title = 'CPU'),
  4, 'a video in a chapter in a lesson in a unit in a course inside a course is four levels down');
select tests.check_equal(
  (select notes_title from public.course_tree('00000000-0000-0000-0000-0000000000c1') where title = 'Booting'),
  'Basics video notes', 'a video comes with its notes');
select tests.check_equal(
  (select string_agg(title, ',' order by position)
     from public.course_tree('00000000-0000-0000-0000-0000000000c1') t
     where t.parent_key = (select key from public.course_tree('00000000-0000-0000-0000-0000000000c1') where title = 'Basics')),
  'Parts of a computer,Booting', 'a group''s chapters and videos come in the centre''s order');
select tests.check_equal(
  (select count(*) from public.course_tree('00000000-0000-0000-0000-0000000000c4')), 0::bigint,
  'a hidden course has no tree for a student');
select tests.check_raises(
  $$select public.remove_content('course', '00000000-0000-0000-0000-0000000000c1', gen_random_uuid())$$,
  'mcc:staff_only', 'a student cannot take anything out');

-- What the website shows before sign-in ------------------------------------------------------
select tests.act_as_anon();
select tests.check_equal(
  (select count(*) from public.public_course_tree('00000000-0000-0000-0000-0000000000c1')), 11::bigint,
  'a visitor sees the whole outline of a published course, without draft tests');
select tests.check_equal(
  (select count(*) from public.public_course_tree('00000000-0000-0000-0000-0000000000c2')), 0::bigint,
  'a visitor sees no outline for a course that is not published');
select tests.check_raises($$select count(*) from public.course_items$$,
  'permission denied', 'a visitor cannot read the tree''s tables');

-- The older tables, for the build released before this change --------------------------------
select tests.act_as_superuser();
select tests.check_equal(
  (select string_agg(l.title, ',' order by sl.position) from public.section_lessons sl
     join public.lessons l on l.id = sl.lesson_id where sl.section_id = '00000000-0000-0000-0000-0000000000a1'),
  'CPU,Parts notes,Booting', 'an older build sees every video and PDF of a unit, from the chapters down');
select tests.check_equal(
  (select string_agg(s.title, ',' order by cs.position) from public.course_sections cs
     join public.sections s on s.id = cs.section_id where cs.course_id = '00000000-0000-0000-0000-0000000000c1'),
  'Fundamentals,Photoshop', 'an older build sees the units of the courses inside a course');

-- Changing the tree --------------------------------------------------------------------------
select tests.act_as(:'owner_id');
select public.reorder_content('course', '00000000-0000-0000-0000-0000000000c1',
  (select array_agg(id order by position desc) from public.course_items
     where course_id = '00000000-0000-0000-0000-0000000000c1'));
select tests.check_equal(
  (select position from public.course_items
     where course_id = '00000000-0000-0000-0000-0000000000c1' and child_course_id = '00000000-0000-0000-0000-0000000000c2'),
  3, 'reordering applies the new order');
select tests.check_raises(
  $$select public.reorder_content('course', '00000000-0000-0000-0000-0000000000c1',
     (select array_agg(id) from public.course_items where course_id = '00000000-0000-0000-0000-0000000000c1' and test_id is null))$$,
  'mcc:order_mismatch', 'a reorder that leaves something out is refused');

select public.remove_content('course', '00000000-0000-0000-0000-0000000000c1',
  (select id from public.course_items where course_id = '00000000-0000-0000-0000-0000000000c1'
     and test_id = '00000000-0000-0000-0000-0000000000e1'));
select tests.check_equal(
  (select string_agg(position::text, ',' order by position) from public.course_items
     where course_id = '00000000-0000-0000-0000-0000000000c1'),
  '0,1,2', 'taking something out closes the gap');
select tests.check(exists (select 1 from public.tests where id = '00000000-0000-0000-0000-0000000000e1'),
  'the test itself stays');

select tests.check(
  public.create_group('section', '00000000-0000-0000-0000-0000000000a2', 'chapter', 'Booting up') is not null,
  'a chapter can be created inside a lesson in one step');
select tests.check_raises(
  $$select public.create_group('section', '00000000-0000-0000-0000-0000000000a3', 'chapter', 'Too deep')$$,
  'mcc:level_not_allowed', 'a chapter cannot be created inside a chapter');

delete from public.sections where id = '00000000-0000-0000-0000-0000000000a3';
select tests.check_equal(
  (select string_agg(l.title, ',' order by sl.position) from public.section_lessons sl
     join public.lessons l on l.id = sl.lesson_id where sl.section_id = '00000000-0000-0000-0000-0000000000a1'),
  'Booting', 'deleting a chapter updates what older builds see');

insert into public.tests (id, title, course_id, duration_minutes, starts_at, ends_at)
values ('00000000-0000-0000-0000-0000000000e3', 'DDTP test', '00000000-0000-0000-0000-0000000000c3',
        20, now(), now() + interval '1 day');
select tests.check_equal(
  (select position from public.course_items where test_id = '00000000-0000-0000-0000-0000000000e3'),
  1, 'a new test given a course goes to the end of that course');

select tests.check_equal(
  (select course_count from public.section_usage where section_id = '00000000-0000-0000-0000-0000000000a1'),
  1, 'the library counts the places a group is used');

-- The older functions still work ---------------------------------------------------------------
select public.attach_lessons('00000000-0000-0000-0000-0000000000a4',
  array['00000000-0000-0000-0000-0000000000b4']::uuid[]);
select tests.check_equal(
  (select string_agg(l.title, ',' order by si.position) from public.section_items si
     join public.lessons l on l.id = si.lesson_id where si.section_id = '00000000-0000-0000-0000-0000000000a4'),
  'Layers,Hidden', 'adding lessons the older way adds them to the tree');

rollback;
