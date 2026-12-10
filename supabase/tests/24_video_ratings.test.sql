-- Stars for a video: a student gives, changes and takes back their own; everyone who can open
-- the video reads the average; nobody reads who gave what; staff read the totals.
begin;

select tests.create_user('owner@test.in') as owner_id \gset
select tests.create_user('asha@test.in') as asha_id \gset
select tests.create_user('ravi@test.in') as ravi_id \gset
select tests.create_user('newcomer@test.in') as newcomer_id \gset
select private.bootstrap_owner('owner@test.in');

insert into public.courses (id, title, is_published)
values ('00000000-0000-0000-0000-0000000000c1', 'Basic Computer', true),
       ('00000000-0000-0000-0000-0000000000c2', 'Tally (draft)', false);
insert into public.lessons (id, kind, title, youtube_video_id)
values ('00000000-0000-0000-0000-0000000000b1', 'video', 'What is a computer', 'aaaaaaaaaaa'),
       ('00000000-0000-0000-0000-0000000000b2', 'video', 'Vouchers', 'bbbbbbbbbbb');
insert into public.lessons (id, kind, title, pdf_path)
values ('00000000-0000-0000-0000-0000000000f1', 'pdf', 'Basics notes', 'f1.pdf');
insert into public.course_items (course_id, lesson_id, position)
values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b1', 0),
       ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000f1', 1),
       ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000b2', 0);

-- Before sign-in -------------------------------------------------------------------------------
select tests.act_as_anon();
select tests.check_raises(
  $$select * from public.rate_lesson('00000000-0000-0000-0000-0000000000b1', 5)$$,
  'permission denied', 'a visitor gives no stars');
select tests.check_raises(
  $$select * from public.lesson_rating('00000000-0000-0000-0000-0000000000b1')$$,
  'permission denied', 'a visitor reads no stars');
select tests.check_raises($$select count(*) from public.lesson_ratings$$, 'permission denied',
  'a visitor cannot read the table');

-- A student --------------------------------------------------------------------------------------
select tests.act_as(:'asha_id');
select tests.check_equal(
  (select coalesce(average::text, 'none') || '/' || ratings || '/' || coalesce(mine::text, 'none')
   from public.lesson_rating('00000000-0000-0000-0000-0000000000b1')),
  'none/0/none', 'a video starts with no stars');
select tests.check_equal(
  (select average::text || '/' || ratings || '/' || mine
   from public.rate_lesson('00000000-0000-0000-0000-0000000000b1', 4)),
  '4.00/1/4', 'giving stars answers with the video''s stars');
select tests.check_equal(
  (select average::text || '/' || ratings || '/' || mine
   from public.rate_lesson('00000000-0000-0000-0000-0000000000b1', 2)),
  '2.00/1/2', 'giving stars again changes them: one person counts once');

select tests.check_raises(
  $$select * from public.rate_lesson('00000000-0000-0000-0000-0000000000b1', 0)$$,
  'mcc:invalid_rating', 'no stars is not a rating');
select tests.check_raises(
  $$select * from public.rate_lesson('00000000-0000-0000-0000-0000000000b1', 6)$$,
  'mcc:invalid_rating', 'five stars is the most');
select tests.check_raises(
  $$select * from public.rate_lesson('00000000-0000-0000-0000-0000000000b2', 5)$$,
  'mcc:lesson_not_found', 'a video in a draft course cannot be given stars');
select tests.check_raises(
  $$select * from public.lesson_rating('00000000-0000-0000-0000-0000000000b2')$$,
  'mcc:lesson_not_found', 'nor can its stars be read');
select tests.check_raises(
  $$select * from public.rate_lesson('00000000-0000-0000-0000-0000000000f1', 5)$$,
  'mcc:lesson_not_found', 'PDF notes take no stars');
select tests.check_raises(
  $$select * from public.rate_lesson('00000000-0000-0000-0000-00000000dead', 5)$$,
  'mcc:lesson_not_found', 'nor does a video that does not exist');

-- The table itself is closed: not even one's own row.
select tests.check_raises($$select count(*) from public.lesson_ratings$$, 'permission denied',
  'a student cannot read the table');
select tests.check_raises(
  $$insert into public.lesson_ratings (user_id, lesson_id, stars)
    values (auth.uid(), '00000000-0000-0000-0000-0000000000b1', 5)$$,
  'permission denied', 'or write to it');
select tests.check_raises($$select * from public.lesson_rating_totals()$$, 'mcc:staff_only',
  'a student cannot read every video''s totals');

-- An account that has not given its mobile number ------------------------------------------------
select tests.act_as_superuser();
update public.profiles set profile_completed_at = null, phone = null where id = :'newcomer_id';
select tests.act_as(:'newcomer_id');
select tests.check_raises(
  $$select * from public.rate_lesson('00000000-0000-0000-0000-0000000000b1', 5)$$,
  'mcc:lesson_not_found', 'an account without a mobile number cannot give stars: it cannot open the video');
select tests.check_raises(
  $$select * from public.lesson_rating('00000000-0000-0000-0000-0000000000b1')$$,
  'mcc:lesson_not_found', 'nor read them');

-- A second student -------------------------------------------------------------------------------
select tests.act_as(:'ravi_id');
select tests.check_equal(
  (select average::text || '/' || ratings || '/' || coalesce(mine::text, 'none')
   from public.lesson_rating('00000000-0000-0000-0000-0000000000b1')),
  '2.00/1/none', 'another student reads the average, and no stars of their own');
select tests.check_equal(
  (select average::text || '/' || ratings || '/' || mine
   from public.rate_lesson('00000000-0000-0000-0000-0000000000b1', 5)),
  '3.50/2/5', 'the average is over everyone who gave stars');

select tests.act_as(:'asha_id');
select tests.check_equal(
  (select average::text || '/' || ratings || '/' || coalesce(mine::text, 'none')
   from public.rate_lesson('00000000-0000-0000-0000-0000000000b1', null)),
  '5.00/1/none', 'stars can be taken back');
select tests.check_equal(
  (select ratings from public.rate_lesson('00000000-0000-0000-0000-0000000000b1', null)),
  1, 'taking back what was not given changes nothing');

-- Staff ------------------------------------------------------------------------------------------
select tests.act_as(:'owner_id');
select tests.check_equal(
  (select lesson_id::text || '/' || average || '/' || ratings from public.lesson_rating_totals()),
  '00000000-0000-0000-0000-0000000000b1/5.00/1', 'staff read the totals of every video with stars');
select tests.check_equal(
  (select ratings from public.rate_lesson('00000000-0000-0000-0000-0000000000b2', 3)),
  1, 'staff can try the stars on a video still in a draft course');
select tests.check_raises($$select count(*) from public.lesson_ratings$$, 'permission denied',
  'staff do not read who gave what either');

-- Leaving ----------------------------------------------------------------------------------------
select tests.act_as_superuser();
delete from auth.users where id = :'ravi_id';
select tests.check_equal((select count(*) from public.lesson_ratings
  where lesson_id = '00000000-0000-0000-0000-0000000000b1'), 0::bigint,
  'a deleted account takes its stars with it');
delete from public.lessons where id = '00000000-0000-0000-0000-0000000000b2';
select tests.check_equal((select count(*) from public.lesson_ratings), 0::bigint,
  'a deleted video takes its stars with it');

rollback;
