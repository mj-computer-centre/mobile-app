# Comments and notifications: how they work

Students ask doubts under a video or a test; the centre and other students answer. A bell tells the people a reply concerns. This page is the behaviour; the tables are in [data-model.md](data-model.md), and the reasons are in [ADR 0015](../adr/0015-comments-and-notifications.md).

## The rules

| Rule             | What happens                                                                                                                                                                                                                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Where            | Under every video, and under a test once it has closed. Not under PDFs.                                                                                                                                                                                                                    |
| Who              | Signed-in students who have given their mobile number, and staff. A visitor reads and writes nothing.                                                                                                                                                                                      |
| Public           | A comment shows at once to every student who can open that video or test, with its author's full name. Staff's comments carry a "Centre" badge.                                                                                                                                            |
| Private doubts   | "Ask the teacher privately" makes a thread only its author and staff see. Its replies are private too.                                                                                                                                                                                     |
| Replies          | One level, like YouTube: a comment has any number of replies, and a reply to a reply joins the same thread. Replies are folded under "View 3 replies".                                                                                                                                     |
| Tests            | A test's comments open when it closes, so nobody reads answers before taking it. While it can still be taken late, they open only to a student who has finished it. Staff can read and write them any time.                                                                                |
| Rules first      | Before a first comment a student accepts the comment rules (`COMMENT_RULES`), once, saved in the database. Google Play asks this of every app where people post.                                                                                                                           |
| Limits           | Text only, 1 to 1,000 characters, at most 10 comments an hour for a student.                                                                                                                                                                                                               |
| Own comments     | An author edits (marked "edited") or deletes their own. Deleting a comment deletes its replies.                                                                                                                                                                                            |
| Reports          | A student reports someone else's comment, once. The third report hides it until staff look, unless staff have looked at it before or pinned it. Its author still sees it, marked hidden. Students are never told how many reports a comment has. The centre's comments cannot be reported. |
| Hiding a person  | A student can hide everything one person writes ("Hide this person's comments") and show them again from "Hidden people". Nobody is told. The centre's comments cannot be hidden.                                                                                                          |
| Staff            | Reply, pin a public comment to the top, hide or restore any comment (which settles its reports), delete any. A hidden thread takes no more replies from students.                                                                                                                          |
| Deleted accounts | Deleting an account deletes that person's comments and the replies under them.                                                                                                                                                                                                             |

## Notifications

The bell (in every tab's header on a phone, a row of the sidebar on a wide screen) carries the number unread and opens the list. A notification is unread until it is pressed, its thread is opened by any route, or "Mark all as read". Pressing one opens the thread it is about, with the reply picked out.

| What happened                                 | Who is told                                                                                                     |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| A student writes a comment or a private doubt | Every member of staff                                                                                           |
| A student replies in a thread                 | The thread's author, and staff (so a follow-up question is seen)                                                |
| The centre replies in a thread                | The thread's author, and the students who wrote in that thread. Nobody else: a reply never tells everyone.      |
| The centre writes a comment of its own        | Nobody                                                                                                          |
| A student reports a comment                   | Every member of staff, once per comment until they have read it                                                 |
| The centre sends a message (Admin → Messages) | Everyone signed in, and their phones as a notification ([overview.md](overview.md), "Messages from the centre") |

Nobody is told about their own comment, or about a comment by someone they have hidden. A student's list leaves out a notification whose comment has since been hidden. Comments and replies are not sent to the phone (backlog CMT-08); only the centre's messages are. For the rest the app asks for the unread count every minute while it (or its browser tab) is in front, and once when it comes back to the front; never in the background. Each check is one small request to Supabase, not to the website's host, and reads only the person's unread rows through a partial index: about 1 KB of data and a third of a millisecond of database time, however long their history is.

## Where the rules are enforced

In the database. Nobody reads or writes `comments`, `comment_reports`, `comment_blocks`, `comment_rules_accepted` or `notifications` directly: the tables have row-level security on and no grants at all.

- **Writes** go through `post_comment`, `reply_to_comment`, `edit_comment`, `delete_comment`, `report_comment`, `hide_comment_author`, `set_comment_hidden` and `set_comment_pinned` (`supabase/migrations/20261203000100_comments.sql` and `20261203000200_comments_moderation.sql`). Each checks who is calling, the mobile number, the rules, the hourly limit, and that the caller may comment there (`private.can_comment_on`) and can see the thread (`private.can_see_comment`).
- **Reads** go through `comment_feed`, `comment_thread`, and for staff `admin_comment_threads` and `admin_comment_counts` (`20261203000300_comments_reading.sql`). Students cannot read other people's profiles, so these functions add the author's name and whether they are staff. Only names and words leave the database: never an email or a mobile number, and a user id only to staff.
- **Notifications** are made by triggers on `comments` and `comment_reports` (`20261203000400_notifications.sql`), so a comment added by any path tells the same people. They are read with `my_notifications` and `my_unread_notification_count`, and marked with `mark_notification_read`, `mark_thread_notifications_read` and `mark_all_notifications_read`.

`supabase/tests/19_comments.test.sql` and `20_notifications.test.sql` hold these rules down.

## In the app

- **`features/comments`**: `CommentsSection` sits on the video page (folded under its heading on a phone, so the next videos stay within reach) and on the test page; `CommentThreadScreen` (`/comment/<id>`) is one thread by itself, which a notification and the staff list open. `commentActions` (`packages/shared/src/comments/comments.ts`) decides which actions a comment's menu offers; the database checks each again.
- **The rules** are asked by the database, not remembered by the app: a first post fails with `comment_rules_required`, the composer shows the rules, and "I agree" saves the answer and sends the comment again.
- **`features/notifications`**: the bell, its count and the list. Opening a thread marks the notifications about it as read.
- **Admin → Comments** (`features/admin/comments`): what waits for a reply, what was reported, the private doubts, and everything.
- **Personal data.** Comments and notifications are fetched under `['comments', …]` and `['notifications', …]` query keys, which are never written to the on-device cache.

## Not built

Push notifications to the phone for comments and replies, pictures or links in comments, mentions, and comments under PDFs. See the backlog (`CMT-*`).
