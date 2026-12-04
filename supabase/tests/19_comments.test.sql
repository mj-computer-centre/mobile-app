-- Comments: who can write where, who sees what, and what staff and students can do to them.
begin;

select tests.create_user('owner@test.in', 'Centre Owner') as owner_id \gset
select tests.create_user('asha@test.in', 'Asha Kumari') as asha_id \gset
select tests.create_user('ravi@test.in', 'Ravi Kumar') as ravi_id \gset
select tests.create_user('priya@test.in', 'Priya Singh') as priya_id \gset
select tests.create_user('sunil@test.in', 'Sunil Das') as sunil_id \gset
select tests.create_user('nomobile@test.in', 'No Mobile', false) as nomobile_id \gset
select private.bootstrap_owner('owner@test.in');

-- A published course with a video and a PDF, a draft course with a video, and three tests:
-- closed, open, and closed with late attempts on (Asha finished that one in time).
insert into public.courses (id, title, is_published)
values ('00000000-0000-0000-0000-0000000000c1', 'ADCA', true),
       ('00000000-0000-0000-0000-0000000000c2', 'Draft course', false);
insert into public.lessons (id, kind, title, pdf_path)
values ('00000000-0000-0000-0000-0000000000f1', 'pdf', 'Mail merge notes', 'f1.pdf');
insert into public.lessons (id, kind, title, youtube_video_id)
values ('00000000-0000-0000-0000-0000000000b1', 'video', 'Mail merge', 'dQw4w9WgXcQ'),
       ('00000000-0000-0000-0000-0000000000b2', 'video', 'Draft video', 'aaaaaaaaaaa');
insert into public.course_items (course_id, lesson_id, position)
values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b1', 0),
       ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000f1', 1),
       ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000b2', 0);
insert into public.tests (id, title, duration_minutes, starts_at, ends_at, is_published, allow_late)
values
  ('00000000-0000-0000-0000-0000000000e1', 'Closed test', 30, now() - interval '3 days', now() - interval '2 days', true, false),
  ('00000000-0000-0000-0000-0000000000e2', 'Open test', 30, now() - interval '1 hour', now() + interval '1 hour', true, false),
  ('00000000-0000-0000-0000-0000000000e3', 'Closed, late allowed', 30, now() - interval '3 days', now() - interval '2 days', true, true);
insert into public.test_attempts (test_id, user_id, started_at, deadline_at, submitted_at)
values ('00000000-0000-0000-0000-0000000000e3', :'asha_id',
        now() - interval '60 hours', now() - interval '59 hours', now() - interval '59 hours 30 minutes');

-- The tables are closed; the rules come first ---------------------------------------------------
select tests.act_as(:'asha_id');

select tests.check_raises($$select count(*) from public.comments$$, 'permission denied',
  'a student cannot read the comments table directly');
select tests.check_raises(
  format($$insert into public.comments (lesson_id, user_id, body)
           values ('00000000-0000-0000-0000-0000000000b1', %L, 'Hello')$$, :'asha_id'),
  'permission denied', 'a student cannot write a comment directly');
select tests.check_raises($$select count(*) from public.comment_reports$$, 'permission denied',
  'nor read who reported what');
select tests.check_raises($$select count(*) from public.comment_blocks$$, 'permission denied',
  'nor read who hid whom');

select tests.check_raises(
  $$select public.post_comment('lesson', '00000000-0000-0000-0000-0000000000b1', 'How do I start a mail merge?')$$,
  'mcc:comment_rules_required', 'a student accepts the comment rules before a first comment');
select public.accept_comment_rules();
select public.accept_comment_rules();

-- Writing ----------------------------------------------------------------------------------------
select public.post_comment('lesson', '00000000-0000-0000-0000-0000000000b1',
  E'  How do I start a mail merge?\n ', false, '00000000-0000-0000-0000-0000000000c1') as doubt \gset

select tests.check_equal(
  (select body || '|' || author_name || '|' || author_is_staff || '|' || is_mine || '|' || (user_id is null)
   from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1')),
  'How do I start a mail merge?|Asha Kumari|false|true|true',
  'a comment is saved trimmed and read back with its author''s name, and no user id');

select tests.check_raises(
  $$select public.post_comment('lesson', '00000000-0000-0000-0000-0000000000b1', E' \n ')$$,
  'mcc:invalid_comment', 'an empty comment is refused');
select tests.check_raises(
  format($$select public.post_comment('lesson', '00000000-0000-0000-0000-0000000000b1', %L)$$, repeat('a', 1001)),
  'mcc:invalid_comment', 'so is one over 1,000 characters');
select tests.check_raises(
  $$select public.post_comment('lesson', '00000000-0000-0000-0000-0000000000f1', 'On a PDF')$$,
  'mcc:comments_closed', 'comments are for videos, not PDFs');
select tests.check_raises(
  $$select public.post_comment('lesson', '00000000-0000-0000-0000-0000000000b2', 'On a hidden video')$$,
  'mcc:comments_closed', 'a student cannot comment on a video they cannot open');
select tests.check_raises(
  $$select public.post_comment('course', '00000000-0000-0000-0000-0000000000c1', 'On a course')$$,
  'mcc:comments_closed', 'only videos and tests take comments');

select tests.act_as(:'nomobile_id');
select tests.check_raises(
  $$select public.post_comment('lesson', '00000000-0000-0000-0000-0000000000b1', 'No number')$$,
  'mcc:mobile_required', 'a student without a mobile number cannot comment');
select tests.check_equal(
  (select count(*) from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1')),
  0::bigint, 'nor read comments');

-- Replies: one level -----------------------------------------------------------------------------
select tests.act_as(:'ravi_id');
select public.accept_comment_rules();
select public.reply_to_comment(:'doubt', 'Mailings tab, then Start Mail Merge.') as ravi_reply \gset

select tests.act_as(:'priya_id');
select public.accept_comment_rules();
select public.reply_to_comment(:'ravi_reply', 'Thanks, that worked for me too.') as priya_reply \gset

select tests.act_as_superuser();
select tests.check_equal(
  (select parent_id from public.comments where id = :'priya_reply'), :'doubt'::uuid,
  'a reply to a reply joins the same thread');
select tests.check_equal(
  (select course_id from public.comments where id = :'priya_reply'),
  '00000000-0000-0000-0000-0000000000c1'::uuid, 'a reply remembers its thread''s course');
select tests.check_raises(
  format($$insert into public.comments (lesson_id, user_id, parent_id, body)
           values ('00000000-0000-0000-0000-0000000000b1', %L, %L, 'Nested')$$, :'asha_id', :'priya_reply'),
  'mcc:comment_action_not_allowed', 'a reply can never sit under another reply');

select tests.act_as(:'asha_id');
select tests.check_equal(
  (select count(*) || '/' || max(thread_total) || '/' || max(comment_total)
   from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1')),
  '3/1/3', 'the feed returns a thread with its replies, and counts threads and comments');

-- Private doubts ---------------------------------------------------------------------------------
select public.post_comment('lesson', '00000000-0000-0000-0000-0000000000b1',
  'I could not attend last week. Can I get the notes?', true) as private_doubt \gset

select tests.act_as(:'ravi_id');
select tests.check_equal(
  (select count(*) from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1') where is_private),
  0::bigint, 'another student does not see a doubt asked privately');
select tests.check_raises(
  format($$select public.reply_to_comment(%L, 'Me too')$$, :'private_doubt'),
  'mcc:comment_not_found', 'nor reply to it');
select tests.check_equal(
  (select count(*) from public.comment_thread(:'private_doubt')), 0::bigint,
  'nor open it by its id');

select tests.act_as(:'owner_id');
select tests.check_equal(
  (select count(*) from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1') where is_private),
  1::bigint, 'staff see private doubts');
select public.reply_to_comment(:'private_doubt', 'Yes, collect them from the office.') as owner_reply \gset
select public.post_comment('lesson', '00000000-0000-0000-0000-0000000000b1', 'Practice this before Sunday.', true) as announcement \gset

select tests.act_as(:'asha_id');
select tests.check_equal(
  (select author_name || '|' || author_is_staff || '|' || is_private
   from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1') where id = :'owner_reply'),
  'Centre Owner|true|true', 'the student sees the centre''s reply in their private thread, marked as staff');
select tests.check_equal(
  (select is_private from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1') where id = :'announcement'),
  false, 'a comment from the centre is never private');

-- Editing and deleting ---------------------------------------------------------------------------
select public.edit_comment(:'doubt', 'How do I start a mail merge in Word 2016?');
select tests.check_equal(
  (select body || '|' || (edited_at is not null)
   from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1') where id = :'doubt'),
  'How do I start a mail merge in Word 2016?|true', 'an author edits their own comment, and it is marked edited');

select tests.act_as(:'ravi_id');
select tests.check_raises(
  format($$select public.edit_comment(%L, 'Changed by Ravi')$$, :'doubt'),
  'mcc:comment_not_found', 'nobody edits another person''s comment');
select tests.check_raises(
  format($$select public.delete_comment(%L)$$, :'doubt'),
  'mcc:comment_not_found', 'nor deletes it');

select tests.act_as(:'priya_id');
select public.delete_comment(:'priya_reply');
select tests.act_as(:'asha_id');
select tests.check_equal(
  (select max(comment_total) from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1')),
  5, 'an author deletes their own reply (two threads of Asha''s, the centre''s, and two replies remain)');

-- Reports ----------------------------------------------------------------------------------------
select tests.check_raises(
  format($$select public.report_comment(%L)$$, :'doubt'),
  'mcc:comment_action_not_allowed', 'a student cannot report their own comment');
select tests.check_raises(
  format($$select public.report_comment(%L)$$, :'announcement'),
  'mcc:comment_action_not_allowed', 'nor a comment from the centre');

select tests.act_as(:'priya_id');
select public.report_comment(:'ravi_reply');
select public.report_comment(:'ravi_reply');
select tests.check_equal(
  (select reported_by_me || '/' || open_reports
   from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1') where id = :'ravi_reply'),
  'true/0', 'a student sees which comments they reported, but never how many reports one has');
select tests.act_as(:'owner_id');
select tests.check_equal(
  (select open_reports from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1') where id = :'ravi_reply'),
  1, 'reporting twice counts once, and staff see the count');

select tests.act_as(:'asha_id');
select public.report_comment(:'ravi_reply');
select tests.check_equal(
  (select count(*) from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1') where id = :'ravi_reply'),
  1::bigint, 'two reports do not hide a comment');
select tests.act_as(:'sunil_id');
select public.report_comment(:'ravi_reply');
select tests.check_equal(
  (select count(*) from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1') where id = :'ravi_reply'),
  0::bigint, 'the third report hides it from other students');
select tests.act_as(:'ravi_id');
select tests.check_equal(
  (select is_hidden from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1') where id = :'ravi_reply'),
  true, 'its author still sees it, marked hidden');

-- Staff: restore, hide, pin ----------------------------------------------------------------------
select tests.check_raises(
  format($$select public.set_comment_hidden(%L, false)$$, :'ravi_reply'),
  'mcc:staff_only', 'only staff restore a comment');
select tests.check_raises(
  format($$select public.set_comment_pinned(%L, true)$$, :'doubt'),
  'mcc:staff_only', 'only staff pin');

select tests.act_as(:'owner_id');
select tests.check_equal(
  (select string_agg(id::text, ',') from public.admin_comment_threads('reported')), :'doubt',
  'staff find the thread with a reported comment');
select tests.check_equal((select reported from public.admin_comment_counts()), 1,
  'and are told how many threads need a look');
select public.set_comment_hidden(:'ravi_reply', false);
select tests.check_equal(
  (select is_hidden || '/' || open_reports
   from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1') where id = :'ravi_reply'),
  'false/0', 'staff restore it, which settles its reports');
select tests.check_equal((select count(*) from public.admin_comment_threads('reported')), 0::bigint,
  'a settled thread leaves the reported list');

-- Three more students report it after staff looked: it is flagged again, never hidden again.
select tests.act_as_superuser();
select tests.create_user('more1@test.in', 'Student 1') as more1_id \gset
select tests.create_user('more2@test.in', 'Student 2') as more2_id \gset
select tests.create_user('more3@test.in', 'Student 3') as more3_id \gset
select tests.act_as(:'more1_id');
select public.report_comment(:'ravi_reply');
select tests.act_as(:'more2_id');
select public.report_comment(:'ravi_reply');
select tests.act_as(:'more3_id');
select public.report_comment(:'ravi_reply');
select tests.act_as_superuser();
select tests.check_equal(
  (select is_hidden from public.comments where id = :'ravi_reply'), false,
  'once staff have looked at a comment, reports no longer hide it by themselves');

select tests.act_as(:'owner_id');
select tests.check_equal(
  (select open_reports from public.admin_comment_threads('reported') where id = :'doubt'), 3,
  'but staff see the new reports');
select public.set_comment_hidden(:'ravi_reply', true);
select tests.act_as(:'asha_id');
select tests.check_equal(
  (select count(*) from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1') where id = :'ravi_reply'),
  0::bigint, 'staff hide a comment from students');

select tests.act_as(:'owner_id');
select public.set_comment_pinned(:'doubt', true);
select tests.check_raises(
  format($$select public.set_comment_pinned(%L, true)$$, :'owner_reply'),
  'mcc:comment_action_not_allowed', 'a reply cannot be pinned');
select tests.check_raises(
  format($$select public.set_comment_pinned(%L, true)$$, :'private_doubt'),
  'mcc:comment_action_not_allowed', 'nor a private doubt');
select tests.act_as(:'sunil_id');
select tests.check_equal(
  (select is_pinned from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1') where id = :'doubt'),
  true, 'students see which comment the centre pinned');

-- New words are not the words the centre pinned.
select tests.act_as(:'asha_id');
select public.edit_comment(:'doubt', 'How do I start a mail merge in Word 2016?');
select tests.check_equal(
  (select is_pinned from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1') where id = :'doubt'),
  true, 'saving a comment without changing it leaves it pinned');
select public.edit_comment(:'doubt', 'How do I start a mail merge in Word 2019?');
select tests.check_equal(
  (select is_pinned || '/' || body
   from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1') where id = :'doubt'),
  'false/How do I start a mail merge in Word 2019?', 'a student who rewrites a pinned comment loses the pin');
select tests.act_as_superuser();
select tests.check_equal(
  (select reviewed_at is null from public.comments where id = :'doubt'), true,
  'and reports can hide the rewritten comment again');
select tests.act_as(:'owner_id');
select public.set_comment_pinned(:'doubt', true);

-- A hidden thread takes no replies from students.
select tests.act_as(:'owner_id');
select public.set_comment_hidden(:'doubt', true);
select tests.check_equal(
  (select is_pinned from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1') where id = :'doubt'),
  false, 'hiding a pinned comment unpins it');
select tests.act_as(:'asha_id');
select tests.check_raises(
  format($$select public.reply_to_comment(%L, 'Why was this hidden?')$$, :'doubt'),
  'mcc:comments_closed', 'the author of a hidden thread sees it but cannot add to it');
select tests.act_as(:'priya_id');
select tests.check_raises(
  format($$select public.reply_to_comment(%L, 'Hello')$$, :'doubt'),
  'mcc:comment_not_found', 'and other students do not see it at all');
select tests.act_as(:'owner_id');
select public.set_comment_hidden(:'doubt', false);
select public.set_comment_hidden(:'ravi_reply', false);

-- Hiding a person --------------------------------------------------------------------------------
select tests.act_as(:'sunil_id');
select tests.check_raises(
  format($$select public.hide_comment_author(%L)$$, :'announcement'),
  'mcc:comment_action_not_allowed', 'the centre''s comments cannot be hidden by a student');
select public.hide_comment_author(:'doubt');
select tests.check_equal(
  (select string_agg(author_name, ',' order by author_name)
   from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1')),
  'Centre Owner', 'after hiding a person, a student sees none of their comments, nor the threads under them');
select tests.check_equal(
  (select string_agg(full_name, ',') from public.my_hidden_comment_authors()), 'Asha Kumari',
  'the student has a list of the people they hid, by name');
select public.unhide_comment_author((select id from public.my_hidden_comment_authors()));
select tests.check_equal(
  (select count(*) from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1') where id = :'doubt'),
  1::bigint, 'and can show them again');

-- Deleting a thread ------------------------------------------------------------------------------
select tests.act_as(:'owner_id');
select public.delete_comment(:'private_doubt');
select tests.act_as_superuser();
select tests.check_equal(
  (select count(*) from public.comments where id in (:'private_doubt', :'owner_reply')), 0::bigint,
  'staff delete any comment, and its replies go with it');

-- Tests: comments open when the test closes -------------------------------------------------------
select tests.act_as(:'ravi_id');
select tests.check_raises(
  $$select public.post_comment('test', '00000000-0000-0000-0000-0000000000e2', 'Is the answer to Q1 B?')$$,
  'mcc:comments_closed', 'a student cannot comment on a test that is still open');
select tests.check_raises(
  $$select public.post_comment('test', '00000000-0000-0000-0000-0000000000e3', 'I have not taken it')$$,
  'mcc:comments_closed', 'nor on a closed test they can still take late');
select public.post_comment('test', '00000000-0000-0000-0000-0000000000e1', 'Question 4 was hard.') as test_comment \gset

select tests.act_as(:'owner_id');
select public.post_comment('test', '00000000-0000-0000-0000-0000000000e2', 'All the best!');
select tests.act_as(:'ravi_id');
select tests.check_equal(
  (select count(*) from public.comment_feed('test', '00000000-0000-0000-0000-0000000000e2')), 0::bigint,
  'nobody reads a test''s comments while it is open, even the centre''s');

select tests.act_as(:'asha_id');
select tests.check_equal(
  (select string_agg(body, ',') from public.comment_feed('test', '00000000-0000-0000-0000-0000000000e1')),
  'Question 4 was hard.', 'a closed test''s comments are open to students');
select public.post_comment('test', '00000000-0000-0000-0000-0000000000e3', 'I finished this one in time.');
select tests.check_equal(
  (select count(*) from public.comment_feed('test', '00000000-0000-0000-0000-0000000000e3')), 1::bigint,
  'with late attempts on, a student who has finished the test can comment on it');

-- One thread by id -------------------------------------------------------------------------------
select tests.check_equal(
  (select count(*) || '|' || max(target_type) || '|' || max(target_title) || '|' || max(course_id::text)
   from public.comment_thread(:'ravi_reply')),
  '2|lesson|Mail merge|00000000-0000-0000-0000-0000000000c1',
  'a thread opens from any comment in it, and says what it is on');
select tests.check_equal(
  (select max(target_type) || '|' || max(target_title) from public.comment_thread(:'test_comment')),
  'test|Closed test', 'a thread on a test names the test');

-- The staff list ---------------------------------------------------------------------------------
select tests.check_equal((select count(*) from public.admin_comment_threads()), 0::bigint,
  'a student gets nothing from the staff list');
select tests.check_equal((select count(*) from public.admin_comment_counts()), 0::bigint,
  'nor from its counts');

select tests.act_as(:'owner_id');
select tests.check_equal(
  (select string_agg(body, ' / ' order by body) from public.admin_comment_threads('unanswered')),
  'How do I start a mail merge in Word 2019? / I finished this one in time. / Question 4 was hard.',
  'unanswered: students'' comments the centre has not replied to');
select public.reply_to_comment(:'doubt', 'Open Mailings, then Start Mail Merge.');
select tests.check_equal(
  (select unanswered || '/' || reported from public.admin_comment_counts()), '2/0',
  'a reply from the centre answers a thread');
select tests.check_equal(
  (select target_title || '|' || reply_count || '|' || staff_replied || '|' || (user_id = :'asha_id')
   from public.admin_comment_threads() where id = :'doubt'),
  'Mail merge|2|true|true', 'the staff list says where a thread is, how long, and who wrote it');

-- Ten an hour ------------------------------------------------------------------------------------
select tests.act_as(:'sunil_id');
select public.accept_comment_rules();
select public.post_comment('lesson', '00000000-0000-0000-0000-0000000000b1', 'Comment ' || n)
from generate_series(1, 10) n;
select tests.check_raises(
  $$select public.post_comment('lesson', '00000000-0000-0000-0000-0000000000b1', 'One too many')$$,
  'mcc:comment_rate_limited', 'a student writes at most 10 comments in an hour');
select tests.act_as_superuser();
update public.comments set created_at = now() - interval '61 minutes' where user_id = :'sunil_id';
select tests.act_as(:'sunil_id');
select public.post_comment('lesson', '00000000-0000-0000-0000-0000000000b1', 'An hour later');
select tests.act_as(:'owner_id');
select public.post_comment('lesson', '00000000-0000-0000-0000-0000000000b1', 'Staff comment ' || n)
from generate_series(1, 11) n;
select tests.check_equal(
  (select max(thread_total) from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1', 5)),
  24, 'staff are not limited, and the feed counts every thread when it returns only a page');
select tests.check_equal(
  (select count(*) from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1', 5) where parent_id is null),
  5::bigint, 'the feed returns the page asked for');

-- A visitor --------------------------------------------------------------------------------------
select tests.act_as_anon();
select tests.check_raises(
  $$select * from public.comment_feed('lesson', '00000000-0000-0000-0000-0000000000b1')$$,
  'permission denied', 'a visitor who has not signed in cannot read comments');
select tests.check_raises(
  $$select public.post_comment('lesson', '00000000-0000-0000-0000-0000000000b1', 'Hello')$$,
  'permission denied', 'nor write them');

rollback;
