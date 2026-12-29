-- Messages from the centre: staff write them, every signed-in person reads them and has them
-- unread until they open them; the phones that can be sent a notification are nobody's to read.
begin;

select tests.create_user('owner@test.in', 'Centre Owner') as owner_id \gset
select tests.create_user('asha@test.in', 'Asha Kumari') as asha_id \gset
select tests.create_user('ravi@test.in', 'Ravi Kumar') as ravi_id \gset
select private.bootstrap_owner('owner@test.in');

-- From before anyone's account: read already.
insert into public.centre_messages (id, title, body, created_at)
values ('00000000-0000-0000-0000-0000000000f0', 'Welcome', 'The centre opens on Monday.',
        now() - interval '30 days');

-- Only staff write ------------------------------------------------------------------------------------
select tests.act_as(:'asha_id');
select tests.check_raises(
  $$insert into public.centre_messages (title) values ('Holiday tomorrow')$$,
  'row-level security', 'a student cannot send a message');
select tests.check_equal(
  tests.rows_affected($$delete from public.centre_messages$$), 0,
  'a student cannot delete one');

select tests.act_as_anon();
select tests.check_raises(
  $$select count(*) from public.centre_messages$$,
  'permission denied', 'a visitor reads no messages');
select tests.check_raises(
  $$select * from public.my_centre_messages()$$,
  'permission denied', 'a visitor has no messages');
select tests.check_raises(
  $$select public.register_push_device('visitor-token-0123456789')$$,
  'permission denied', 'a visitor registers no phone');

select tests.act_as(:'owner_id');
insert into public.centre_messages (id, title, body)
values ('00000000-0000-0000-0000-0000000000f1', 'Holiday tomorrow', 'The centre is closed on 1 January.'),
       ('00000000-0000-0000-0000-0000000000f2', 'Update the app', '');
select tests.check_equal(
  (select created_by from public.centre_messages where id = '00000000-0000-0000-0000-0000000000f1'),
  :'owner_id'::uuid, 'a message records who sent it');
select tests.check_equal(public.my_unread_centre_message_count(), 0,
  'a message waits in nobody''s bell who sent it');
select tests.check_raises(
  $$insert into public.centre_messages (title, created_by) values ('Not me', '$$ || :'asha_id' || $$')$$,
  'row-level security', 'staff cannot send one in someone else''s name');
select tests.check_raises(
  $$insert into public.centre_messages (title) values ('   ')$$,
  'centre_messages_title_check', 'a message needs a heading');
select tests.check_raises(
  $$insert into public.centre_messages (title) values (repeat('a', 81))$$,
  'centre_messages_title_check', 'a heading is 80 characters at most');
select tests.check_raises(
  $$insert into public.centre_messages (title, body) values ('Long', repeat('a', 1001))$$,
  'centre_messages_body_check', 'the message is 1,000 characters at most');

-- Every student reads them, unread at first ----------------------------------------------------------------
select tests.act_as(:'asha_id');
select tests.check_equal(
  (select string_agg(title || ':' || is_read, ',' order by created_at desc, title)
   from public.my_centre_messages()),
  'Holiday tomorrow:false,Update the app:false,Welcome:true',
  'a student reads every message, newest first; one from before their account counts as read');
select tests.check_equal(public.my_unread_centre_message_count(), 2,
  'the bell counts the two new ones');

select public.mark_centre_message_read('00000000-0000-0000-0000-0000000000f1');
select public.mark_centre_message_read('00000000-0000-0000-0000-0000000000f1');
select tests.check_equal(public.my_unread_centre_message_count(), 1,
  'opening one reads it, however often');
select public.mark_centre_message_read('00000000-0000-0000-0000-00000000dead');
select tests.act_as_superuser();
select tests.check_equal(
  (select count(*) from public.centre_message_reads where user_id = :'asha_id'), 1::bigint,
  'a message that is not there is not marked');

select tests.act_as(:'ravi_id');
select tests.check_equal(public.my_unread_centre_message_count(), 2,
  'what one student read is still unread for another');
select public.mark_all_centre_messages_read();
select tests.check_equal(public.my_unread_centre_message_count(), 0, '"Mark all as read" reads them all');
select tests.check_raises(
  $$select count(*) from public.centre_message_reads$$,
  'permission denied', 'who has read what is read only through the functions');

-- Phones ---------------------------------------------------------------------------------------------------
select public.register_push_device('phone-one-token-0123456789');
select public.register_push_device('phone-one-token-0123456789');
select tests.check_raises(
  $$select count(*) from public.push_devices$$,
  'permission denied', 'nobody signed in reads the phones, not even their own');
select tests.check_raises(
  $$select public.register_push_device('short')$$,
  'push_devices_token_check', 'a token is what Firebase gives, not a short word');

select tests.act_as_superuser();
select tests.check_equal(
  (select user_id from public.push_devices where token = 'phone-one-token-0123456789'),
  :'ravi_id'::uuid, 'registering a phone twice keeps one row, his');

select tests.act_as(:'asha_id');
select public.unregister_push_device('phone-one-token-0123456789');
select tests.act_as_superuser();
select tests.check_equal(
  (select count(*) from public.push_devices), 1::bigint,
  'a student cannot take someone else''s phone off');

select tests.act_as(:'asha_id');
select public.register_push_device('phone-one-token-0123456789');
select tests.act_as_superuser();
select tests.check_equal(
  (select user_id from public.push_devices where token = 'phone-one-token-0123456789'),
  :'asha_id'::uuid, 'the phone is the last person''s to sign in on it');

select tests.act_as(:'asha_id');
select public.unregister_push_device('phone-one-token-0123456789');
select tests.act_as_superuser();
select tests.check_equal(
  (select count(*) from public.push_devices), 0::bigint, 'signing out takes the phone off');

-- Deleting ------------------------------------------------------------------------------------------------
select tests.act_as(:'owner_id');
select tests.check_equal(
  tests.rows_affected($$delete from public.centre_messages where id = '00000000-0000-0000-0000-0000000000f1'$$),
  1, 'staff delete a message');
select tests.act_as_superuser();
select tests.check_equal(
  (select count(*) from public.centre_message_reads
   where message_id = '00000000-0000-0000-0000-0000000000f1'),
  0::bigint, 'and who had read it goes with it');

select tests.act_as(:'ravi_id');
select public.register_push_device('phone-two-token-0123456789');
select tests.act_as_superuser();
delete from auth.users where id = :'ravi_id';
select tests.check_equal(
  (select count(*) from public.push_devices)
    + (select count(*) from public.centre_message_reads where user_id = :'ravi_id'),
  0::bigint, 'deleting an account takes its phones and what it read');

rollback;
