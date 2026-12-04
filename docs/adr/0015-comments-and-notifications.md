# 0015 — Comments read and written through functions; a bell that asks

**Status:** Accepted, 3 Dec 2026.

## Context

The owner wanted a comment section under every video and test: public by default, with a way to ask the teacher privately; replies one level deep; moderation that does not wait for staff; and a bell that tells the people a reply concerns, read or unread.

Three things shaped the design:

- A student cannot read another student's profile (rule 2, and [ADR 0003](0003-supabase-backend.md)), but a comment has to show its author's name.
- Who may see a comment depends on several things at once: whether the thread is private, whether it or its comment is hidden, whether the reader has hidden its author, whether the test it is on has closed, and whether the reader is staff. A row-level-security policy that said all of that would be long, slow and easy to get subtly wrong.
- Google Play requires an app where people post to have them accept rules first, to let them report content, and to let them block a person.

## Decision

- **No direct access to the tables.** `comments`, `comment_reports`, `comment_blocks`, `comment_rules_accepted` and `notifications` have row-level security on and no grants. Every read and write is a security-definer function that checks the caller and returns only what they may see, with the author's name added. This is the pattern the leaderboards already use. Names and words leave the database; user ids go to staff only.
- **One level of threads.** A reply points at a top-level comment; a trigger refuses anything deeper and copies the thread's target and privacy onto the reply, so every row knows what it is on.
- **Comments on a test wait for it to close**, and while late attempts are on, for the reader to finish their own: the same idea as the answer key ([ADR 0009](0009-tests-timed-and-marked-in-the-database.md)).
- **Moderation after the fact.** Comments show at once. Three reports hide a comment until staff look; once staff have looked (hidden it, restored it, or pinned it), reports no longer hide it by themselves. Reports are settled, not deleted, so a student reports a comment once.
- **Rules accepted in the database**, and asked for by the database: a first post fails with `comment_rules_required`, so no client has to remember.
- **Notifications are rows made by triggers**, one per person per event, so every path that adds a comment tells the same people. A reply tells the thread's author and, when the centre replied, the students in that thread; never everyone.
- **The bell asks; nothing is pushed.** The app fetches the unread count every minute while it is in front (never in the background), and once when it comes back. Push notifications need Firebase, a device-token table and an edge function; they are a later story (CMT-08) that can read the same `notifications` rows.

## Consequences

- The comment functions are the whole security boundary for this feature, so each rule has a check in `supabase/tests/19_comments.test.sql` or `20_notifications.test.sql`.
- Reading goes through functions, so there is no realtime subscription: a new comment appears on the next fetch (pull to refresh, reopening the page, or after writing one yourself).
- A notification can arrive up to a minute late, and not at all while the app is closed.
- The polling is cheap enough for the free plans: it goes to Supabase, not to the website's host; the count reads only unread rows (`notifications_unread_idx`), measured at a third of a millisecond with 10,000 notifications of history, and an answer is about 1 KB. 500 students with the app open an hour a day would use under 1 GB of Supabase's 5 GB of monthly egress. If the centre outgrows that, lengthen the interval or move to push.
- Deleting an account deletes its comments and the replies under them, the centre's answers included.
- Comments show a student's full name and words to other students. The privacy policy says so, and the Play Console's Data safety form lists them (docs/operations/play-store-listing.md).
