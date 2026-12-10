-- Notices on Home: staff write them; signed-in people read the ones that are showing; a visitor
-- reads none. And the banners they replace are switched off.
begin;

select tests.create_user('owner@test.in') as owner_id \gset
select tests.create_user('asha@test.in') as asha_id \gset
select private.bootstrap_owner('owner@test.in');

insert into public.courses (id, title, is_published)
values ('00000000-0000-0000-0000-0000000000c1', 'ADCA', true);

-- Only staff write ---------------------------------------------------------------------------------
select tests.act_as(:'asha_id');
select tests.check_raises(
  $$insert into public.home_notices (title) values ('Holiday tomorrow')$$,
  'row-level security', 'a student cannot write a notice');
select tests.check_raises(
  $$select public.reorder_home_notices(array[]::uuid[])$$,
  'mcc:staff_only', 'a student cannot reorder the notices');

select tests.act_as_anon();
select tests.check_raises(
  $$insert into public.home_notices (title) values ('Holiday tomorrow')$$,
  'permission denied', 'a visitor cannot write a notice');
select tests.check_raises(
  $$select count(*) from public.home_notices$$,
  'permission denied', 'a visitor reads no notices');
select tests.check_raises(
  $$select public.reorder_home_notices(array[]::uuid[])$$,
  'permission denied', 'a visitor cannot reorder the notices');

select tests.act_as(:'owner_id');
insert into public.home_notices (id, title, body, kind)
values ('00000000-0000-0000-0000-0000000000d1', 'Today''s class', 'MS Excel at 4 pm.', 'class');
insert into public.home_notices (id, title, kind, link_kind, audience)
values ('00000000-0000-0000-0000-0000000000d2', 'Update the app', 'update', 'store', 'app');
insert into public.home_notices (id, title, link_kind, course_id, link_label)
values ('00000000-0000-0000-0000-0000000000d3', 'New course', 'course',
        '00000000-0000-0000-0000-0000000000c1', 'See the course');
insert into public.home_notices (id, title, link_kind, link_url, is_active)
values ('00000000-0000-0000-0000-0000000000d4', 'Fill the form', 'url',
        'https://forms.example/abc', false);
insert into public.home_notices (id, title, ends_at)
values ('00000000-0000-0000-0000-0000000000d5', 'Yesterday''s class', now() - interval '1 hour');
insert into public.home_notices (id, title, ends_at)
values ('00000000-0000-0000-0000-0000000000d6', 'Holiday on Friday', now() + interval '2 days');
select tests.check_equal((select count(*) from public.home_notices), 6::bigint,
  'staff write notices, and read them all: off and ended ones too');
select tests.check_equal(
  (select string_agg(title, ',' order by position) from public.home_notices),
  'Holiday on Friday,Yesterday''s class,Fill the form,New course,Update the app,Today''s class',
  'a new notice comes first');

-- What a notice may hold ---------------------------------------------------------------------------
select tests.check_raises(
  $$insert into public.home_notices (title) values ('   ')$$,
  'home_notices_title_check', 'a notice needs a heading');
select tests.check_raises(
  $$insert into public.home_notices (title) values (repeat('a', 81))$$,
  'home_notices_title_check', 'a heading is 80 characters at most');
select tests.check_raises(
  $$insert into public.home_notices (title, body) values ('Long', repeat('a', 401))$$,
  'home_notices_body_check', 'the message is 400 characters at most');
select tests.check_raises(
  $$insert into public.home_notices (title, kind) values ('Odd', 'party')$$,
  'home_notices_kind_check', 'the look is one the app knows');
select tests.check_raises(
  $$insert into public.home_notices (title, audience) values ('Odd', 'ios')$$,
  'home_notices_audience_check', 'it shows everywhere, in the app or on the website');
select tests.check_raises(
  $$insert into public.home_notices (title, link_kind, link_url) values ('Odd', 'url', 'http://plain.example')$$,
  'home_notices_link_url_check', 'a web link is https');
select tests.check_raises(
  $$insert into public.home_notices (title, link_kind, link_url) values ('Odd', 'url', 'https://a.example/x y')$$,
  'home_notices_link_url_check', 'a web link has no spaces');
select tests.check_raises(
  $$insert into public.home_notices (title, link_kind) values ('Odd', 'url')$$,
  'home_notices_link_matches', 'a web link needs its address');
select tests.check_raises(
  $$insert into public.home_notices (title, link_kind, link_url) values ('Odd', 'store', 'https://a.example')$$,
  'home_notices_link_matches', 'an address goes with a web link only');
select tests.check_raises(
  $$insert into public.home_notices (title, link_kind, course_id) values ('Odd', 'none', '00000000-0000-0000-0000-0000000000c1')$$,
  'home_notices_link_matches', 'a course goes with a course link only');
select tests.check_raises(
  $$insert into public.home_notices (title, link_label) values ('Odd', '  ')$$,
  'home_notices_link_label_check', 'the button''s words are not blank');

-- What a student sees ------------------------------------------------------------------------------
select tests.act_as(:'asha_id');
select tests.check_equal(
  (select string_agg(title, ',' order by position) from public.home_notices),
  'Holiday on Friday,New course,Update the app,Today''s class',
  'a student reads the notices that are on and have not ended');
select tests.check_equal(
  tests.rows_affected($$update public.home_notices set title = 'Changed'$$), 0,
  'a student cannot change a notice');
select tests.check_equal(
  tests.rows_affected($$delete from public.home_notices$$), 0,
  'a student cannot remove a notice');

-- Staff change, reorder and remove ----------------------------------------------------------------
select tests.act_as(:'owner_id');
select public.reorder_home_notices(array[
  '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d2',
  '00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000d4',
  '00000000-0000-0000-0000-0000000000d5', '00000000-0000-0000-0000-0000000000d6']::uuid[]);
select tests.check_equal(
  (select string_agg(title, ',' order by position) from public.home_notices),
  'Today''s class,Update the app,New course,Fill the form,Yesterday''s class,Holiday on Friday',
  'staff put the notices in order');
select tests.check_raises(
  $$select public.reorder_home_notices(array['00000000-0000-0000-0000-0000000000d1']::uuid[])$$,
  'mcc:order_mismatch', 'a new order names every notice once');
select tests.check_raises(
  $$select public.reorder_home_notices(array[
      '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d1',
      '00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000d4',
      '00000000-0000-0000-0000-0000000000d5', '00000000-0000-0000-0000-0000000000d6']::uuid[])$$,
  'mcc:order_mismatch', 'a notice cannot be named twice in the order');

insert into public.home_notices (id, title)
values ('00000000-0000-0000-0000-0000000000d7', 'Fees due on Monday');
select tests.check_equal(
  (select title from public.home_notices order by position limit 1),
  'Fees due on Monday', 'a notice written after the reorder still comes first');
select tests.check_equal(
  (select count(distinct position) from public.home_notices), 7::bigint,
  'no two notices share a place');
insert into public.home_notices (title, position) values ('Pushed in', 3);
select tests.check_equal(
  (select title from public.home_notices order by position limit 1),
  'Pushed in', 'a new notice goes first whatever place it asks for');
delete from public.home_notices where title = 'Pushed in';

update public.home_notices set is_active = false where title = 'Today''s class';
update public.home_notices set ends_at = now() + interval '1 day' where title = 'Yesterday''s class';
select tests.act_as(:'asha_id');
select tests.check_equal(
  (select string_agg(title, ',' order by position) from public.home_notices),
  'Fees due on Monday,Update the app,New course,Yesterday''s class,Holiday on Friday',
  'switching a notice off hides it; a later end time brings one back');

select tests.act_as(:'owner_id');
delete from public.courses where id = '00000000-0000-0000-0000-0000000000c1';
select tests.check_equal(
  (select link_kind || ':' || coalesce(course_id::text, 'none') from public.home_notices
    where title = 'New course'),
  'course:none', 'deleting the course leaves the notice, without a course to open');
select tests.check_equal(
  tests.rows_affected($$delete from public.home_notices where title = 'Fill the form'$$), 1,
  'staff remove a notice');

-- The banners -------------------------------------------------------------------------------------
select tests.act_as_superuser();
insert into public.banners (image_path, is_active) values ('banners/old.jpg', true);
-- The line the migration ran, on a banner like the one that was there.
update public.banners set is_active = false where is_active;
select tests.act_as(:'asha_id');
select tests.check_equal((select count(*) from public.banners), 0::bigint,
  'builds from before the notices find no banner to show');

rollback;
