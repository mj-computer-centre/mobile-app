-- A background colour and a text colour for a course, unit, lesson or chapter: staff choose
-- them, everyone who can see the course reads them (the tree carries them), and the columns hold
-- a name, never a shade.
begin;

select tests.create_user('owner@test.in') as owner_id \gset
select tests.create_user('asha@test.in') as asha_id \gset
select private.bootstrap_owner('owner@test.in');

insert into public.courses (id, title, is_published)
values ('00000000-0000-0000-0000-0000000000c1', 'ADCA', true),
       ('00000000-0000-0000-0000-0000000000c2', 'DCA', true);
insert into public.sections (id, title, level)
values ('00000000-0000-0000-0000-0000000000a1', 'Fundamentals', 'unit'),
       ('00000000-0000-0000-0000-0000000000a2', 'Basics', 'lesson'),
       ('00000000-0000-0000-0000-0000000000a3', 'Parts of a computer', 'chapter');

select tests.check(
  (select bool_and(color is null and text_color is null) from public.courses)
    and (select bool_and(color is null and text_color is null) from public.sections),
  'nothing has a colour until the centre chooses one');

-- Staff choose ------------------------------------------------------------------------------------
select tests.act_as(:'owner_id');
select public.add_content('course', '00000000-0000-0000-0000-0000000000c1', 'course',
  array['00000000-0000-0000-0000-0000000000c2']::uuid[]);
select public.add_content('course', '00000000-0000-0000-0000-0000000000c2', 'section',
  array['00000000-0000-0000-0000-0000000000a1']::uuid[]);
select public.add_content('section', '00000000-0000-0000-0000-0000000000a1', 'section',
  array['00000000-0000-0000-0000-0000000000a2']::uuid[]);
select public.add_content('section', '00000000-0000-0000-0000-0000000000a2', 'section',
  array['00000000-0000-0000-0000-0000000000a3']::uuid[]);

select tests.check_equal(
  tests.rows_affected($$update public.courses set color = 'teal' where title = 'DCA'$$), 1,
  'staff give a course a colour');
select tests.check_equal(
  tests.rows_affected($$update public.sections set color = 'violet' where title = 'Fundamentals'$$), 1,
  'staff give a unit a colour');
select tests.check_equal(
  tests.rows_affected($$update public.sections set color = 'yellow' where title = 'Parts of a computer'$$), 1,
  'staff give a chapter a colour');
select tests.check_raises(
  $$update public.courses set color = '#FF0000' where title = 'ADCA'$$,
  'courses_color_check', 'a course''s colour is a name, not a shade');
select tests.check_raises(
  $$update public.sections set color = 'Deep Blue' where title = 'Basics'$$,
  'sections_color_check', 'a group''s colour is one lower-case word');
select tests.check_raises(
  $$update public.sections set color = '' where title = 'Basics'$$,
  'sections_color_check', 'no colour is null, not an empty name');
select tests.check_equal(
  tests.rows_affected($$update public.sections set color = 'violet', level = 'unit' where title = 'Fundamentals'$$), 1,
  'a colour can be saved with the other details');

select tests.check_equal(
  tests.rows_affected($$update public.courses set text_color = 'red' where title = 'DCA'$$), 1,
  'staff give a course''s title a colour');
select tests.check_equal(
  tests.rows_affected($$update public.sections set text_color = 'blue' where title = 'Basics'$$), 1,
  'staff give a lesson''s title a colour, with no background colour');
select tests.check_raises(
  $$update public.courses set text_color = '#FF0000' where title = 'ADCA'$$,
  'courses_text_color_check', 'a title''s colour is a name, not a shade');
select tests.check_raises(
  $$update public.sections set text_color = 'Dark Red' where title = 'Basics'$$,
  'sections_text_color_check', 'a group''s title colour is one lower-case word');

-- The tree carries it -------------------------------------------------------------------------------
select tests.check_equal(
  (select string_agg(coalesce(color, '-'), ',' order by depth)
     from public.course_tree('00000000-0000-0000-0000-0000000000c1')),
  'teal,violet,-,yellow',
  'the tree gives each course and group its colour, and null where none was chosen');
select tests.check_equal(
  (select color from public.course_tree('00000000-0000-0000-0000-0000000000c2')
    where title = 'Fundamentals'),
  'violet', 'a group has the same colour in every course it sits in');
select tests.check_equal(
  (select string_agg(coalesce(text_color, '-'), ',' order by depth)
     from public.course_tree('00000000-0000-0000-0000-0000000000c1')),
  'red,-,blue,-',
  'the tree gives each course and group its title''s colour too');

-- A student reads, and cannot choose ----------------------------------------------------------------
select tests.act_as(:'asha_id');
select tests.check_equal(
  (select color from public.courses where title = 'DCA'), 'teal',
  'a student reads a course''s colour');
select tests.check_equal(
  (select string_agg(coalesce(color, '-'), ',' order by depth)
     from public.course_tree('00000000-0000-0000-0000-0000000000c1')),
  'teal,violet,-,yellow',
  'a student''s tree has the colours');
select tests.check_equal(
  tests.rows_affected($$update public.courses set color = 'red'$$), 0,
  'a student cannot change a course''s colour');
select tests.check_equal(
  tests.rows_affected($$update public.sections set color = 'red'$$), 0,
  'a student cannot change a group''s colour');
select tests.check_equal(
  tests.rows_affected($$update public.sections set text_color = 'red'$$), 0,
  'or the colour of its title');

-- A visitor: the published course's own colour, and the outline's ----------------------------------
select tests.act_as_anon();
select tests.check_equal(
  (select color from public.courses where title = 'DCA'), 'teal',
  'a visitor reads a published course''s colour');
select tests.check_equal(
  (select string_agg(coalesce(color, '-'), ',' order by depth)
     from public.public_course_tree('00000000-0000-0000-0000-0000000000c1')),
  'teal,violet,-,yellow',
  'the public outline has the colours');
select tests.check_equal(
  (select string_agg(coalesce(text_color, '-'), ',' order by depth)
     from public.public_course_tree('00000000-0000-0000-0000-0000000000c1')),
  'red,-,blue,-',
  'and the colours of the titles');
select tests.check_raises(
  $$update public.courses set color = 'red'$$,
  'permission denied', 'a visitor cannot change a colour');

-- Taking the colour away -------------------------------------------------------------------------
select tests.act_as(:'owner_id');
update public.courses set color = null where title = 'DCA';
select tests.check(
  (select color is null from public.course_tree('00000000-0000-0000-0000-0000000000c1')
    where title = 'DCA'),
  'staff take a colour away again');

rollback;
