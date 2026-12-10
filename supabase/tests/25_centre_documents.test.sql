-- Documents for a branch: staff write them; signed-in people read the ones switched on; a
-- visitor reads none; a row can only ever name a Google Drive item.
begin;

select tests.create_user('owner@test.in') as owner_id \gset
select tests.create_user('asha@test.in') as asha_id \gset
select tests.create_user('newcomer@test.in') as newcomer_id \gset
select private.bootstrap_owner('owner@test.in');

select tests.act_as_superuser();
select id as makhdumpur_id from public.centres order by position limit 1 \gset
select id as paibigha_id from public.centres order by position offset 1 limit 1 \gset

-- Only staff write ---------------------------------------------------------------------------------
select tests.act_as(:'asha_id');
select tests.check_raises(
  $$insert into public.centre_documents (title, drive_kind, drive_id)
    values ('Time table', 'file', '1AbCdEfGhIjKlMnOpQrStUvWxYz012345')$$,
  'row-level security', 'a student cannot add a document');

select tests.act_as_anon();
select tests.check_raises(
  $$insert into public.centre_documents (title, drive_kind, drive_id)
    values ('Time table', 'file', '1AbCdEfGhIjKlMnOpQrStUvWxYz012345')$$,
  'permission denied', 'a visitor cannot add a document');
select tests.check_raises($$select count(*) from public.centre_documents$$, 'permission denied',
  'a visitor reads no documents');

select tests.act_as(:'owner_id');
insert into public.centre_documents (id, centre_id, title, drive_kind, drive_id)
values ('00000000-0000-0000-0000-0000000000d1', null, 'Fee chart', 'file',
        '1AbCdEfGhIjKlMnOpQrStUvWxYz012345');
insert into public.centre_documents (id, centre_id, title, drive_kind, drive_id)
values ('00000000-0000-0000-0000-0000000000d2', :'makhdumpur_id', 'Time table', 'spreadsheet',
        '1BbCdEfGhIjKlMnOpQrStUvWxYz012345-_abcdefghij');
insert into public.centre_documents (id, centre_id, title, drive_kind, drive_id, is_active)
values ('00000000-0000-0000-0000-0000000000d3', :'paibigha_id', 'Batch list (not ready)',
        'document', '1CbCdEfGhIjKlMnOpQrStUvWxYz012345', false);
select tests.check_equal((select count(*) from public.centre_documents), 3::bigint,
  'staff add documents, and read them all');

-- What a document may hold -------------------------------------------------------------------------
select tests.check_raises(
  $$insert into public.centre_documents (title, drive_kind, drive_id)
    values ('  ', 'file', '1AbCdEfGhIjKlMnOpQrStUvWxYz012345')$$,
  'centre_documents_title_check', 'a document needs a name');
select tests.check_raises(
  $$insert into public.centre_documents (title, drive_kind, drive_id)
    values (repeat('a', 121), 'file', '1AbCdEfGhIjKlMnOpQrStUvWxYz012345')$$,
  'centre_documents_title_check', 'a name is 120 characters at most');
select tests.check_raises(
  $$insert into public.centre_documents (title, drive_kind, drive_id)
    values ('Folder', 'folder', '1AbCdEfGhIjKlMnOpQrStUvWxYz012345')$$,
  'centre_documents_drive_kind_check', 'a folder is not a document');
select tests.check_raises(
  $$insert into public.centre_documents (title, drive_kind, drive_id)
    values ('Odd', 'file', 'https://evil.example/x')$$,
  'centre_documents_drive_id_check', 'the id is an id, never an address');
select tests.check_raises(
  $$insert into public.centre_documents (title, drive_kind, drive_id)
    values ('Odd', 'file', 'abc/../def?x=1')$$,
  'centre_documents_drive_id_check', 'the id cannot carry a path or a query');
select tests.check_raises(
  $$insert into public.centre_documents (title, drive_kind, drive_id)
    values ('Odd', 'file', 'short')$$,
  'centre_documents_drive_id_check', 'the id has a sensible length');
select tests.check_raises(
  $$insert into public.centre_documents (centre_id, title, drive_kind, drive_id)
    values ('00000000-0000-0000-0000-00000000dead', 'Odd', 'file',
            '1AbCdEfGhIjKlMnOpQrStUvWxYz012345')$$,
  'centre_documents_centre_id_fkey', 'the branch must exist');

-- A student reads what is switched on --------------------------------------------------------------
select tests.act_as(:'asha_id');
select tests.check_equal(
  (select string_agg(title, ',' order by title) from public.centre_documents),
  'Fee chart,Time table', 'a student reads the documents that are switched on, of every branch');
select tests.check_equal(
  tests.rows_affected($$update public.centre_documents set title = 'Mine'$$), 0,
  'a student cannot change a document');
select tests.check_equal(
  tests.rows_affected($$delete from public.centre_documents$$), 0,
  'a student cannot remove a document');

-- An account that has not given its mobile number reads none ---------------------------------------
select tests.act_as_superuser();
update public.profiles set profile_completed_at = null, phone = null where id = :'newcomer_id';
select tests.act_as(:'newcomer_id');
select tests.check_equal((select count(*) from public.centre_documents), 0::bigint,
  'an account without a mobile number reads no documents, as it opens no lessons');

-- Staff change and remove --------------------------------------------------------------------------
select tests.act_as(:'owner_id');
update public.centre_documents set is_active = true
where id = '00000000-0000-0000-0000-0000000000d3';
select tests.act_as(:'asha_id');
select tests.check_equal((select count(*) from public.centre_documents), 3::bigint,
  'switched on, it shows');

select tests.act_as(:'owner_id');
delete from public.centre_documents where id = '00000000-0000-0000-0000-0000000000d1';
select tests.check_equal((select count(*) from public.centre_documents), 2::bigint,
  'staff remove a document');
delete from public.centres where id = :'paibigha_id';
select tests.check_equal(
  (select string_agg(title, ',') from public.centre_documents), 'Time table',
  'a branch that is removed takes its documents with it');

rollback;
