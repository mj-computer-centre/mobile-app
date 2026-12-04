-- Notifications: who is told about which comment, and how they are read.
begin;

select tests.create_user('owner@test.in', 'Centre Owner') as owner_id \gset
select tests.create_user('admin@test.in', 'Staff Member') as admin_id \gset
select tests.create_user('asha@test.in', 'Asha Kumari') as asha_id \gset
select tests.create_user('ravi@test.in', 'Ravi Kumar') as ravi_id \gset
select tests.create_user('priya@test.in', 'Priya Singh') as priya_id \gset
select tests.create_user('sunil@test.in', 'Sunil Das') as sunil_id \gset
select tests.create_user('meena@test.in', 'Meena Devi') as meena_id \gset
select private.bootstrap_owner('owner@test.in');
insert into public.staff (user_id, role) values (:'admin_id', 'admin');

insert into public.courses (id, title, is_published)
values ('00000000-0000-0000-0000-0000000000c1', 'ADCA', true);
insert into public.lessons (id, kind, title, youtube_video_id)
values ('00000000-0000-0000-0000-0000000000b1', 'video', 'Mail merge', 'dQw4w9WgXcQ');
insert into public.course_items (course_id, lesson_id, position)
values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b1', 0);
insert into public.comment_rules_accepted (user_id)
values (:'asha_id'), (:'ravi_id'), (:'priya_id'), (:'sunil_id'), (:'meena_id');

-- How many notifications a person has, read or not, as the database owner sees it.
create function pg_temp.notified(p_user uuid) returns bigint
language sql as $$ select count(*) from public.notifications where user_id = p_user $$;

-- A student's comment tells staff ----------------------------------------------------------------
select tests.act_as(:'asha_id');
select public.post_comment('lesson', '00000000-0000-0000-0000-0000000000b1',
  E'How do I start\na mail merge?', false, '00000000-0000-0000-0000-0000000000c1') as doubt \gset
select tests.check_equal(public.my_unread_notification_count(), 0,
  'nobody is told about their own comment');
select tests.check_raises($$select count(*) from public.notifications$$, 'permission denied',
  'a student cannot read the notifications table directly');

select tests.act_as(:'owner_id');
select tests.check_equal(public.my_unread_notification_count(), 1,
  'a student''s comment tells every member of staff');
select tests.check_equal(
  (select kind || '|' || actor_name || '|' || actor_is_staff || '|' || target_type || '|' || target_title
          || '|' || snippet || '|' || (thread_id = :'doubt') || '|' || (read_at is null)
   from public.my_notifications()),
  'comment_new|Asha Kumari|false|lesson|Mail merge|How do I start a mail merge?|true|true',
  'the notification says who wrote what, where, and which thread to open');
select tests.act_as(:'admin_id');
select tests.check_equal(public.my_unread_notification_count(), 1, 'the other member of staff too');

-- A student's reply tells the thread's author, and staff -----------------------------------------
select tests.act_as(:'ravi_id');
select public.reply_to_comment(:'doubt', 'Open the Mailings tab.') as ravi_reply \gset
select tests.check_equal(public.my_unread_notification_count(), 0, 'not the student who replied');

select tests.act_as(:'asha_id');
select tests.check_equal(
  (select kind || '|' || actor_name || '|' || is_reply_to_me || '|' || (comment_id = :'ravi_reply')
          || '|' || (thread_id = :'doubt')
   from public.my_notifications()),
  'comment_reply|Ravi Kumar|true|true|true', 'a reply tells the person whose comment it answers');
select tests.act_as(:'owner_id');
select tests.check_equal(public.my_unread_notification_count(), 2,
  'and staff, so a follow-up is not missed');

-- The centre's reply tells the people in the thread, nobody else ---------------------------------
select public.reply_to_comment(:'doubt', 'Mailings, then Start Mail Merge, then Letters.') as owner_reply \gset
select tests.check_equal(public.my_unread_notification_count(), 2, 'not the member of staff who replied');

select tests.act_as(:'asha_id');
select tests.check_equal(
  (select actor_name || '|' || actor_is_staff || '|' || is_reply_to_me
   from public.my_notifications() where comment_id = :'owner_reply'),
  'Centre Owner|true|true', 'the centre''s reply tells the student who asked');
select tests.act_as(:'ravi_id');
select tests.check_equal(
  (select kind || '|' || is_reply_to_me from public.my_notifications()),
  'comment_reply|false', 'and the other student who wrote in the thread');
select tests.act_as(:'priya_id');
select tests.check_equal(public.my_unread_notification_count(), 0,
  'but no student outside the thread');
select tests.act_as_superuser();
select tests.check_equal(pg_temp.notified(:'admin_id'), 2::bigint,
  'nor the other member of staff (they heard of the comment and the student''s reply only)');

select tests.act_as(:'owner_id');
select public.post_comment('lesson', '00000000-0000-0000-0000-0000000000b1', 'Class test on Sunday.') as announcement \gset
select tests.act_as_superuser();
select tests.check_equal(
  (select count(*) from public.notifications where comment_id = :'announcement'), 0::bigint,
  'a comment from the centre tells nobody');

-- Private doubts ---------------------------------------------------------------------------------
select tests.act_as(:'priya_id');
select public.post_comment('lesson', '00000000-0000-0000-0000-0000000000b1', 'May I pay the fee next week?', true) as private_doubt \gset
select tests.act_as(:'owner_id');
select tests.check_equal(
  (select is_private from public.my_notifications() where comment_id = :'private_doubt'), true,
  'staff are told about a private doubt, marked private');
select public.reply_to_comment(:'private_doubt', 'Yes, by the 10th.') as private_reply \gset
select tests.act_as_superuser();
select tests.check_equal(
  (select string_agg(user_id::text, ',') from public.notifications where comment_id = :'private_reply'),
  :'priya_id', 'the centre''s private reply tells only the student who asked');

-- Read and unread --------------------------------------------------------------------------------
select tests.act_as(:'asha_id');
select tests.check_equal(public.my_unread_notification_count(), 2, 'two unread for Asha');
select public.mark_notification_read(
  (select id from public.my_notifications() where comment_id = :'ravi_reply'));
select tests.check_equal(
  (select public.my_unread_notification_count() || '/' || count(*) from public.my_notifications()),
  '1/2', 'reading one leaves the other unread, and both stay in the list');

select tests.act_as_superuser();
select id as asha_unread from public.notifications where user_id = :'asha_id' and read_at is null \gset
select tests.act_as(:'ravi_id');
select public.mark_notification_read(:'asha_unread');
select tests.act_as(:'asha_id');
select tests.check_equal(public.my_unread_notification_count(), 1,
  'nobody can read another person''s notification for them');

select public.mark_thread_notifications_read(:'ravi_reply');
select tests.check_equal(public.my_unread_notification_count(), 1,
  'a thread is named by its first comment, not by a reply');
select public.mark_thread_notifications_read(:'doubt');
select tests.check_equal(public.my_unread_notification_count(), 0,
  'opening a thread reads every notification about it');

select tests.act_as(:'owner_id');
select public.mark_all_notifications_read();
select tests.check_equal(public.my_unread_notification_count(), 0, 'mark all as read');
select tests.act_as(:'admin_id');
select tests.check_equal(public.my_unread_notification_count(), 3,
  'which reads only the caller''s own');

-- Hidden people and hidden comments --------------------------------------------------------------
select tests.act_as(:'ravi_id');
select public.post_comment('lesson', '00000000-0000-0000-0000-0000000000b1', 'Is there a shortcut for this?') as ravi_doubt \gset
select tests.act_as(:'sunil_id');
select public.post_comment('lesson', '00000000-0000-0000-0000-0000000000b1', 'Something rude.') as rude \gset
select tests.act_as(:'ravi_id');
select public.hide_comment_author(:'rude');
select tests.act_as(:'sunil_id');
select public.reply_to_comment(:'ravi_doubt', 'Something rude again.') as rude_reply \gset
select tests.act_as_superuser();
select tests.check_equal(
  (select count(*) from public.notifications where comment_id = :'rude_reply' and user_id = :'ravi_id'),
  0::bigint, 'a reply from someone you have hidden does not notify you');
select tests.check_equal(
  (select count(*) from public.notifications where comment_id = :'rude_reply'), 2::bigint,
  'staff still hear of it');

select tests.act_as(:'asha_id');
select tests.check_equal((select count(*) from public.my_notifications()), 2::bigint,
  'Asha has two notifications in her list');
select tests.act_as(:'owner_id');
select public.set_comment_hidden(:'ravi_reply', true);
select tests.act_as(:'asha_id');
select tests.check_equal(
  (select string_agg(actor_name, ',') from public.my_notifications()), 'Centre Owner',
  'a notification about a comment staff have hidden leaves a student''s list');

-- Reports ----------------------------------------------------------------------------------------
select tests.act_as(:'owner_id');
select public.mark_all_notifications_read();
select tests.act_as(:'asha_id');
select public.report_comment(:'rude');
select tests.act_as(:'owner_id');
select tests.check_equal(
  (select kind || '|' || actor_name || '|' || snippet from public.my_notifications() where read_at is null),
  'comment_reported|Sunil Das|Something rude.', 'a report tells staff which comment, and whose');
select tests.act_as(:'priya_id');
select public.report_comment(:'rude');
select tests.act_as(:'owner_id');
select tests.check_equal(public.my_unread_notification_count(), 1,
  'a second report adds nothing while the first is unread');
select public.mark_all_notifications_read();
select tests.act_as(:'meena_id');
select public.report_comment(:'rude');
select tests.act_as(:'owner_id');
select tests.check_equal(public.my_unread_notification_count(), 1,
  'a report after staff read the last one tells them again');

-- Deleting ---------------------------------------------------------------------------------------
select public.delete_comment(:'doubt');
select tests.act_as_superuser();
select tests.check_equal(
  (select count(*) from public.notifications
   where comment_id in (:'doubt', :'ravi_reply', :'owner_reply')),
  0::bigint, 'deleting a thread deletes the notifications about it');

-- A visitor --------------------------------------------------------------------------------------
select tests.act_as_anon();
select tests.check_raises($$select * from public.my_notifications()$$, 'permission denied',
  'a visitor has no notifications to read');
select tests.check_raises($$select public.my_unread_notification_count()$$, 'permission denied',
  'nor a count');

rollback;
