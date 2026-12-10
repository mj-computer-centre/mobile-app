-- Live classes: staff mark a video as a stream; a student reads the live classes of the courses
-- they can open, with a place to open each from; only the function's own client claims a turn
-- to ask YouTube.
begin;

select tests.create_user('owner@test.in') as owner_id \gset
select tests.create_user('asha@test.in') as asha_id \gset
select private.bootstrap_owner('owner@test.in');

insert into public.courses (id, title, is_published, sort_order)
values ('00000000-0000-0000-0000-0000000000c1', 'ADCA', true, 2),
       ('00000000-0000-0000-0000-0000000000c2', 'Tally (draft)', false, 3),
       ('00000000-0000-0000-0000-0000000000c3', 'DCA', true, 1);
insert into public.courses (id, title, is_published, coming_soon, sort_order)
values ('00000000-0000-0000-0000-0000000000c4', 'CCC (coming soon)', true, true, 0);
insert into public.sections (id, title)
values ('00000000-0000-0000-0000-0000000000a1', 'MS Excel');
insert into public.course_items (course_id, section_id, position)
values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1', 0),
       ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-0000000000a1', 0);
insert into public.lessons (id, kind, title, youtube_video_id, live_status, live_starts_at)
values ('00000000-0000-0000-0000-0000000000b1', 'video', 'Excel: live class', 'aaaaaaaaaaa',
        'live', now() - interval '10 minutes'),
       ('00000000-0000-0000-0000-0000000000b2', 'video', 'Tally: live class', 'bbbbbbbbbbb',
        'live', now()),
       ('00000000-0000-0000-0000-0000000000b3', 'video', 'Word: tomorrow', 'ccccccccccc',
        'upcoming', now() + interval '1 day'),
       ('00000000-0000-0000-0000-0000000000b5', 'video', 'CCC: live class', 'eeeeeeeeeee',
        'live', now()),
       ('00000000-0000-0000-0000-0000000000b6', 'video', 'In no course', 'fffffffffff',
        'live', now());
insert into public.lessons (id, kind, title, youtube_video_id)
values ('00000000-0000-0000-0000-0000000000b4', 'video', 'An ordinary video', 'ddddddddddd');
insert into public.section_items (section_id, lesson_id, position)
values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1', 0),
       ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b4', 1);
insert into public.course_items (course_id, lesson_id, position)
values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b3', 1),
       ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000b2', 0),
       ('00000000-0000-0000-0000-0000000000c4', '00000000-0000-0000-0000-0000000000b5', 0);

-- What a stream may be ---------------------------------------------------------------------------
select tests.check_raises(
  $$update public.lessons set live_status = 'ended' where id = '00000000-0000-0000-0000-0000000000b4'$$,
  'lessons_live_status_check', 'a video is about to be live, live, or neither');
select tests.check_raises(
  $$update public.lessons set live_starts_at = now() where id = '00000000-0000-0000-0000-0000000000b4'$$,
  'lessons_live_start_needs_status', 'an ordinary video has no start time');
select tests.check_raises(
  $$insert into public.lessons (kind, title, pdf_path, live_status) values ('pdf', 'Notes', 'n.pdf', 'live')$$,
  'lessons_live_is_video', 'PDF notes are never live');

-- Before sign-in -------------------------------------------------------------------------------
select tests.act_as_anon();
select tests.check_raises($$select count(*) from public.live_lessons()$$, 'permission denied',
  'a visitor reads no live classes');
select tests.check_raises($$select public.claim_live_check()$$, 'permission denied',
  'a visitor cannot claim a turn to ask YouTube');

-- A student --------------------------------------------------------------------------------------
select tests.act_as(:'asha_id');
select tests.check_equal(
  (select string_agg(title || '=' || live_status, ', ' order by title) from public.live_lessons()),
  'Excel: live class=live, Word: tomorrow=upcoming',
  'a student reads the live classes of open courses: not a draft''s, not a coming-soon one''s, not one in no course');
select tests.check_equal(
  (select title from public.live_lessons() limit 1), 'Excel: live class',
  'what is on now comes before what is still to start');
select tests.check_equal(
  (select course_title || '/' || (parent_key is not null)::text from public.live_lessons()
   where lesson_id = '00000000-0000-0000-0000-0000000000b1'),
  'DCA/true', 'a class that sits in two courses opens from the first in the centre''s order, inside its unit');
select tests.check_equal(
  (select course_title || '/' || (parent_key is null)::text from public.live_lessons()
   where lesson_id = '00000000-0000-0000-0000-0000000000b3'),
  'ADCA/true', 'a class straight in a course has no unit above it');
select tests.check_equal(
  (select (c.key = l.parent_key)::text
   from public.live_lessons() l
   join public.course_tree(l.course_id) c on c.item_type = 'section'
   where l.lesson_id = '00000000-0000-0000-0000-0000000000b1'),
  'true', 'the place given is a place in that course''s tree');
select tests.check_equal(
  tests.rows_affected(
    $$update public.lessons set live_status = 'live' where id = '00000000-0000-0000-0000-0000000000b4'$$),
  0, 'a student cannot mark a video live');
select tests.check_raises($$select public.claim_live_check()$$, 'permission denied',
  'a student cannot claim a turn to ask YouTube');
select tests.check_raises($$select count(*) from private.live_check$$, 'permission denied',
  'or read when YouTube was last asked');

-- Staff ------------------------------------------------------------------------------------------
select tests.act_as(:'owner_id');
select tests.check_equal((select count(*) from public.live_lessons()), 2::bigint,
  'staff are shown the same list as students: what Home will show');
update public.lessons set live_status = null, live_starts_at = null, duration_seconds = 3600
where id = '00000000-0000-0000-0000-0000000000b1';
select tests.check_equal(
  (select string_agg(title, ',') from public.live_lessons()), 'Word: tomorrow',
  'a class that has ended is an ordinary video again');
select tests.check_raises($$select public.claim_live_check()$$, 'permission denied',
  'staff cannot claim a turn either: only the function');

-- The function's turn ----------------------------------------------------------------------------
select tests.act_as_superuser();
set local role service_role;
select tests.check_equal(public.claim_live_check(), true, 'the first to ask gets the turn');
select tests.check_equal(public.claim_live_check(), false, 'a second ask within 45 seconds does not');
reset role;
update private.live_check set checked_at = now() - interval '46 seconds';
set local role service_role;
select tests.check_equal(public.claim_live_check(), true, 'after 45 seconds there is a turn again');
reset role;

rollback;
