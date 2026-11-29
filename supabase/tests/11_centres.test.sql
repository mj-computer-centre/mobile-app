-- The centre's branches: anyone reads them (the website's Contact page), only staff change them.
begin;

select tests.create_user('owner@test.in') as owner_id \gset
select tests.create_user('asha@test.in') as asha_id \gset
select private.bootstrap_owner('owner@test.in');

-- The migration adds the three branches the centre listed, main branch first.
select tests.check_equal(
  (select string_agg(name, ',' order by position) from public.centres),
  'Makhdumpur Centre,Paibigha Centre,Kespa (Allipur) Centre',
  'the three branches are there, in the centre''s order');
select tests.check(
  (select address from public.app_settings) like '%Makhdumpur, Jehanabad',
  'older builds show the main branch''s address');

-- Before sign-in ---------------------------------------------------------------------------------
select tests.act_as_anon();
select tests.check_equal((select count(*) from public.centres), 3::bigint,
  'a visitor reads the branches');
select tests.check_raises($$insert into public.centres (name, address) values ('Fake', 'Nowhere')$$,
  'permission denied', 'a visitor cannot add a branch');
select tests.check_raises($$select public.reorder_centres(array[]::uuid[])$$,
  'permission denied', 'a visitor cannot reorder the branches');

-- A student --------------------------------------------------------------------------------------
select tests.act_as(:'asha_id');
select tests.check_equal((select count(*) from public.centres), 3::bigint,
  'a student reads the branches');
select tests.check_raises($$insert into public.centres (name, address) values ('Fake', 'Nowhere')$$,
  'row-level security', 'a student cannot add a branch');
select tests.check_equal(
  tests.rows_affected($$update public.centres set address = 'Changed'$$), 0,
  'a student cannot change a branch');
select tests.check_equal(
  tests.rows_affected($$delete from public.centres$$), 0,
  'a student cannot remove a branch');
select tests.check_raises(
  $$select public.reorder_centres(array(select id from public.centres order by position desc))$$,
  'mcc:staff_only', 'a student cannot reorder the branches');

-- Staff ------------------------------------------------------------------------------------------
select tests.act_as(:'owner_id');
insert into public.centres (name, address, map_url, position)
values ('Jehanabad Town Centre', 'Station Road, Jehanabad', 'https://maps.app.goo.gl/abc', 3);
select tests.check_equal((select count(*) from public.centres), 4::bigint, 'staff add a branch');
select tests.check_equal(
  tests.rows_affected($$update public.centres set address = 'Near the bus stand, Jehanabad' where name = 'Jehanabad Town Centre'$$),
  1, 'staff change a branch');
select tests.check_raises(
  $$insert into public.centres (name, address) values ('   ', 'Somewhere')$$,
  'centres_name_check', 'a branch needs a name');
select tests.check_raises(
  $$insert into public.centres (name, address, map_url) values ('Gaya', 'Gaya', 'http://maps.example')$$,
  'centres_map_url_check', 'a Maps link must be https');

select public.reorder_centres(array(
  select id from public.centres order by (name = 'Jehanabad Town Centre') desc, position));
select tests.check_equal(
  (select string_agg(name, ',' order by position) from public.centres),
  'Jehanabad Town Centre,Makhdumpur Centre,Paibigha Centre,Kespa (Allipur) Centre',
  'staff reorder the branches');
select tests.check_raises(
  $$select public.reorder_centres(array(select id from public.centres limit 2))$$,
  'mcc:order_mismatch', 'a new order must name every branch once');

select tests.check_equal(
  tests.rows_affected($$delete from public.centres where name = 'Jehanabad Town Centre'$$), 1,
  'staff remove a branch');

rollback;
