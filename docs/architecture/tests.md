# Tests: how they work

A test is a set of multiple-choice questions that students answer against a clock. The owner or staff create it in Admin → Tests; students take it in the Tests tab of the app or on the website. This page is the behaviour; the tables are in [data-model.md](data-model.md).

## The rules

| Rule                   | What happens                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Window                 | Every test has an opening and a closing time. A student can start any time in between.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Time allowed           | Starting sets the student's deadline: the test's minutes from now, or the closing time if that comes first. So everyone is finished when the test closes, and the owner can look at results straight away.                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Time for each question | A choice on the test form, "Time for each question": **Off** (the default: one clock for the whole test) or 15 seconds to 5 minutes. With a time, the questions come one at a time in order; each has that time, then the next comes by itself, and **Next question** moves on early. Nobody goes back, and nobody reads a question before its turn. The test lasts as long as its questions (or until it closes), so it has no minutes of its own. See "A time for each question" below.                                                                                                                                          |
| One attempt            | A student takes a test once, unless it allows retakes (below). Closing the app does not stop the clock; opening the test again carries on with the same attempt and the answers saved so far (on a test that counts leaving, closing the app is a leave: see the next but one row).                                                                                                                                                                                                                                                                                                                                                |
| Retakes                | A switch on the test form, "Let students retake it" (off by default; staff can change it any time). While the test is open, a student who has finished can take it again as many times as they like: each retake is a new attempt with the full minutes (or until closing). Every attempt is kept; the best one counts in their score, the results, the rank and test series. Retakes stop at the closing time, before the answers are shown, and a late attempt cannot be retaken. Switching retakes off stops further retakes and keeps the attempts made.                                                                       |
| Leaving the test       | A choice on the test form, "If a student leaves the test": **Nothing** (the default), **Warn once**, or **Submit it**. Leaving is opening another app or tab, going to the home screen, or locking the phone; closing or reloading the test's page counts too. With "Warn once" the first leave brings a warning and the second submits the test as it is; with "Submit it" the first does. The rule an attempt started under stays with it. The results mark who left, how often and for how long, whose test was submitted for it, and who took the test in an older app that cannot report leaving. See "Leaving a test" below. |
| Missed tests ("late")  | If the owner switches on "Let students who missed it take it later", a student who did not take the test in its window can still start it afterwards. They get the full minutes and the attempt is marked late. The switch can be turned on after the test has ended (Admin → Tests → the test → Results).                                                                                                                                                                                                                                                                                                                         |
| Time over              | Answers are refused 60 seconds after the deadline (the minute covers a slow connection on the last answer). An attempt whose deadline has passed counts as finished even if the student never pressed Submit.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Score                  | Shown to the student as soon as their attempt is finished: the sum of the marks of correctly answered questions. No negative marking.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Rank                   | Shown once the test window has ended, among students who took it in time, by each student's best attempt. Best score first; a faster finish breaks a tie. Late attempts have no rank.                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Seeing the answers     | After the window has ended, and only if the test has "Show students the correct answers" on. While other students can still take the test, nobody sees the key.                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Starting afresh        | Staff can delete all of one student's attempts at a test from the results ("Let this student take the test again"), for a dead phone or no internet.                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Drafts                 | A test is a draft until "Show to students" is on. Staff can try a draft themselves.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

Question limits: two to six options, one correct; 1 to 100 marks; up to 200 questions a test.

## Where the rules are enforced

In the database, not in the app. `start_test`, `save_test_answers` and `submit_test` (`supabase/migrations/20261128000200_tests_access.sql`) check the server's clock, so a phone with the wrong time or a modified app cannot start early, answer after time is up, or take a test twice. `start_test` never makes a second attempt; a retake is asked for with `retake_test` (`supabase/migrations/20261202000100_test_retakes.sql`), which refuses unless the test allows retakes and is open (`mcc:retake_not_allowed`, `mcc:retake_closed`), so older builds of the app cannot retake by accident. `start_test` also refuses a student who has not given their mobile number (`mcc:mobile_required`). Row-level security keeps questions from students until they have started, and the answer key from students always: they receive it only through `test_attempt_review`, which returns nothing until the window has ended.

A time for each question is kept there too: the database says which question is on and until when, keeps only the answer to that question, and moves on by its own clock (`current_test_question`, `next_test_question`, `supabase/migrations/20261229000100_question_timer.sql`).

Leaving is counted there too: the app can only report that a student left or came back (`leave_test_attempt`, `enter_test_attempt`, `supabase/migrations/20261204000100_test_leaving.sql`); the database counts the leaves, and submits the test when they are more than its rule allows.

`supabase/tests/05_tests_taking.test.sql`, `06_tests_admin.test.sql`, `17_test_retakes.test.sql`, `21_test_leaving.test.sql` and `27_question_timer.test.sql` hold these rules down, one check per row of the table above.

## In the app

- **Phase.** `testPhase` (`packages/shared/src/tests/status.ts`) turns a test and the student's attempt into one of `upcoming`, `open`, `in_progress`, `finished`, `late_open`, `missed`. Every screen draws from it.
- **The clock.** `my_tests` returns the server's time. The app keeps the difference from the phone's clock (`serverClockOffset`) and counts down against server time (`useServerNow`), so a wrong phone clock neither shortens nor lengthens a test.
- **Saving answers.** Each choice is saved as it is made. A save that fails (no signal) is retried, and Submit sends every answer again, so nothing depends on each small save getting through. When the clock reaches zero the app submits by itself.
- **Scores are computed, not stored.** `private.attempt_marks` joins answers to the key when a result is read. Fixing a wrong key in the editor re-marks everyone at once.
- **Personal data.** Attempts and scores are fetched under `['tests', …]` query keys, which are never written to the on-device cache.

## A time for each question

The owner asked on 29 December 2026 for "a timer for each question in test, controllable while test creation: whether they want per question timer, and if then how much time (30 secs, 1 minute)". [ADR 0020](../adr/0020-a-time-for-each-question.md) has the reasons.

**The rule.** `tests.question_seconds` is the time each question gets, 10 to 600 seconds, or null for the whole-test clock. The form offers Off, 15, 30 and 45 seconds, 1 minute, 1 minute 30 seconds, and 2, 3 and 5 minutes (`questionTimerChoices`, `packages/shared/src/tests/question-timer.ts`, which also holds every sentence students and staff read about it). A test with a time has `duration_minutes` worked out by the database (every question's time, rounded up to a minute; triggers on `tests` and `test_questions`), so every screen that shows minutes stays right, and the form hides its minutes box.

**An attempt copies it.** When an attempt starts (`start_test` or `retake_test`; a trigger, so both), it takes the test's `question_seconds` and the ids of its questions in order (`question_ids`), and its deadline is their time added up, or the closing time if that comes first. A change to the test afterwards (another time, a question added) changes only attempts started later.

**Where a student is.** `question_index` is the question they were on at `question_started_at`. Each question after it starts `question_seconds` later, so the question on at any moment is worked out from the clock (`private.question_position`): a phone that is off or out of signal is moved on all the same, with no request. `next_test_question(attempt, from, answer)` is Next: if question `from` is still the one on, its answer is kept, the next question starts now, and the deadline comes nearer (the questions left, at their full time). On the last question it submits the test. A press for a question that has already gone (its time ran out first, or the same press sent twice) moves nothing.

**Answers.** `private.apply_test_answers`, which every save, submit and leave goes through, keeps only the answer to the question on, and for 10 seconds after a question's time runs out, the answer to that one (a tap in its last moment on a slow connection). Not after Next or Submit: the answer went with the press. Answers to any other question are dropped without an error, so the app's Submit, which sends every answer it has, can change nothing it should not.

**Reading the questions.** While a timed attempt runs, `private.has_attempt` answers false, so row-level security gives the student none of the test's questions: each comes from `current_test_question` in its turn, with its time and what was chosen. After the attempt they read them as for any test, and the review is the same.

**Older builds.** A build from before this reads the questions all at once and would show none. `start_test` and `retake_test` take `p_can_time_questions`, which newer builds send; without it a timed test does not start (`mcc:app_update_required`). The older build shows its message for an error it does not know ("Something went wrong"); the student updates and starts with the full time. An attempt already running is returned to any build.

**In the app.** `TakeTestScreen` gives a timed attempt to `TimedTestRunner` (`features/tests/components/timed-test-runner.tsx`): the question, its own countdown in the header (amber at 10 seconds, red at 5), Next question (Submit test on the last), no question grid and no Previous. When the countdown reaches nought it asks for the next question with the answer chosen; the database is right if it moved on first. A move lost on a poor connection is sent again every 3 seconds. The screen stays on for the whole test. Leaving is watched as on any test. The rule is in "Before you start", and the test's facts say "30 seconds a question".

## Test series

A series is a named set of tests in the centre's order, such as ten practice tests before the ADCA exam (`test_series`, `test_series_items`; `supabase/migrations/20261201000300_test_series.sql`). It only groups tests:

- Each test keeps its own window, duration, late-attempt switch and review. The series does not unlock tests one after another (the owner's choice, 1 December 2026).
- A test can be in several series. A student takes it once; that attempt and score count in every series that holds it, and the test still appears on its own in the Tests tab.
- Students see published series, and in them only published tests, in the Series tab of the Tests page (`?tab=series`); the Tests tab lists every test, those in a series too. A series with no published test is not shown. The series page shows the tests in order, how many are done, and the marks scored in the finished ones (`seriesProgress`, `packages/shared/src/tests/series.ts`), worked out from `my_tests` in the app.
- Staff work on tests and series on one page, Admin → Tests, in two tabs (`?tab=series` opens the second; Admin → Test series lands there). The Tests tab sorts tests into Current, Past and Drafts, and each row says which series the test is in. On the Series tab staff make a series and move series up or down.
- In a series staff make a new test right inside it (New test opens with the series chosen), add tests made before, reorder them or take them out. The New test form can also put a test into a series, and a test's own page lists its series, with "Add to a series". Taking a test out of a series, or deleting a series, never deletes a test or a result.
- Visitors see a published series' name, description and test count on the website's Tests page (`public_test_series`), never which tests it holds.

## Leaderboards

Every test and every test series has a leaderboard on its page, for signed-in students (the owner chose, 2 December 2026): the top 10 by full name, with gold, silver and bronze medals for places 1 to 3, and the student's own place below when it is lower ("You are 23rd of 61").

- A test ranks each student's best attempt taken in time: highest score first, the faster one first on a tie; the same score and time share a place (and a medal). A series adds up each student's best scores in its published tests: highest total, then more tests done, then less time.
- It is live: it shows as soon as one student has finished, marked "So far" while the test (or any test of the series) is open, and "Final" once it has closed. Scores only; answers stay hidden until the test closes, as before.
- Late attempts and staff are not on it. Visitors who have not signed in, and students who have not given their mobile number, get nothing.
- `test_leaderboard` and `series_leaderboard` (`supabase/migrations/20261202000200_leaderboards.sql`) return names and numbers only, never a user id, email or mobile number; `supabase/tests/18_leaderboards.test.sql` holds the rules. The privacy policy says who sees what.

## Leaving a test

A test can count the times a student leaves it and submit itself when they are too many ([ADR 0016](../adr/0016-leaving-a-test.md)). The owner asked for it on 4 December 2026, to stop students looking answers up in another app.

**The rule.** `tests.leaves_allowed` is how many times a student may leave before the test is submitted: null (not watched, the default), 1 ("Warn once") or 0 ("Submit it"). The form shows it as three choices (`LEAVE_RULE_CHOICES`, `packages/shared/src/tests/leaving.ts`, which also holds every sentence students and staff read about it). An attempt copies the rule when it starts and keeps it, so a change to the test applies to tests started afterwards.

**What counts as leaving.**

- In the Android app: the app going to the background (the home screen, another app, the recent-apps screen, a locked or switched-off screen, a call that is answered).
- On the website: the page being hidden (another tab, a minimised window, another window covering it, a locked screen).
- Either: the test's screen being closed while the test runs (the browser's Back button, a reload, the app being shut). A reload or a shut app cannot report itself; it is counted when the student comes back.

The notification shade, a dialog of the app itself, the "All questions" sheet, and a swipe up from the bottom edge that is not finished are not leaving (the last one checked on Android 16: the app is not paused until the gesture completes). Nor is anything a student does after pressing Submit or after the time is up: reporting stops while the test is ending, so a student who submits on a poor connection and puts the phone down is not marked. The screen is kept on during a watched test, so a phone that locks itself is never the reason; a browser that cannot keep the screen on says so on the test.

**What it cannot see.** A second phone, a book or a person beside the student; another window open beside the browser; another app in a split screen on Android. A student on a build of the app from before this (build 11 or older) is not watched at all, and someone who rewrites the app can stop it reporting. It is a deterrent, and the results say honestly when an attempt was not watched.

**How it is counted.**

- Each unbroken stay in the test is a _visit_ with an id the app makes up. `enter_test_attempt(attempt, visit, away seconds, seconds ago)` says the student came into the test; `leave_test_attempt(attempt, visit, answers, seconds ago)` says they left.
- The database remembers every visit it has seen (`visit_ids`). A leave is counted once, for the current visit only; a visit seen before is never a new one. So any report can be sent twice, or arrive after newer ones, and change nothing.
- A new visit while the last one was never closed is a leave nobody reported, and is counted then.
- Every report says how long ago it happened, because it can wait a long time for a connection. What counts is whether the test was running then (before the deadline, and before it was submitted), not when the report arrives: a string of leaves and returns delivered after the deadline is counted exactly as it would have been in time, and nothing that happened after the test was over is counted.
- When `leave_count` passes the attempt's `leaves_allowed`, the database submits a running attempt (`submitted_at`, `ended_for_leaving`); an attempt that is over by the time the report arrives is only marked. The score is worked out from the answers as always.
- The answers sent with a leave are kept only when that leave ends a running test. A sheet from an earlier leave, arriving late, must not undo answers saved since.
- Nothing at all is recorded for an attempt whose rule is off.
- Time away is kept too (`away_seconds`, never more than the attempt had lasted). A student who never comes back was away until their time ran out; the leave that ends a test adds nothing.

**In the app.** `LeaveWatch` (`packages/shared/src/tests/leave-watch.ts`) keeps the reports in a queue and delivers them in order, trying again every few seconds, so a poor connection neither loses a leave nor counts it twice. A request with no answer after 15 seconds is abandoned and sent again, so one that hangs cannot hold up the rest. The watch also stops the student on what the device knows: when the leaves it has seen are more than the rule allows, the test is over on the screen at once, and "You left the test" stays up until the report gets through (the clock keeps running behind it; if the time runs out first, "Time is up" takes over). If the database then says it counted fewer, the database is right and the test goes on.

There is one watch for an attempt for as long as the app runs (`features/tests/use-leave-watch.ts`). The test's screen calls `start` when it appears and `stop` when it goes; closing the screen while the test runs is a leave, opening it again is coming back, and what could not be delivered in between is still in the queue, and is sent every few seconds whether or not the screen is open. Two screens showing the same test share the watch and count as one, and the route is singular, so a double tap on Start opens one screen. The hook feeds the watch from `AppState` and keeps the screen on.

Three things that look like leaving are not counted:

- **After Submit.** Reporting stops while a submit is on its way. If the app is shut before the answer comes, a note on the device (`lib/submit-note.ts`: the attempt's id and the visit's, nothing else) lets the next opening carry on with the same visit, so the student is not marked for it.
- **The centre took the test down.** When the test is unpublished or the attempt is ended from elsewhere while a student is in it, the screen closes by no doing of theirs, and nothing is reported.
- **An earlier attempt.** An answer about an earlier attempt that arrives after a retake has begun never replaces the newer attempt in the list (`rememberAttempt`).

On a watched test the runner has no "Leave for now", Back offers to submit, the rule stays in sight, a sheet warns after a counted leave, and closing the browser tab asks first.

**What students are told.** The rule is in "Before you start" and in the question asked before the clock starts. Their result says when a test was submitted because they left, or that they left and the centre can see it.

**What staff see.** A "Leaving watched" mark on the test in Admin → Tests. In the results: how many students left, and on each student's row "Left once", "Submitted for leaving", "Not watched: older app" or "Left in another attempt" (`leaveFlags`). A student's attempt page says how often and for how long. The downloaded file has three more columns. A test submitted by mistake (a phone call, a dead battery) is put right with "Let this student take the test again".

Tests: `supabase/tests/21_test_leaving.test.sql` for the database's rules; `leave-watch.test.ts`, `leave-watch-screens.test.ts` and `leaving.test.ts` in `packages/shared/src/tests` for the queue, the screen opening and closing, and the wording (the first two run the watch against `leave-watch-fake.ts`, a copy of the database's rules with a clock). `leave-watch-random.test.ts` plays 2,000 made-up afternoons of leaving, coming back, lost connections, submits and time running out, and checks each time that the database never counts a leave nobody made and, once everything is delivered, has counted every one that was.

## Adding questions quickly

Admin → Tests → a test → "Upload or paste many questions" takes a Word file (.docx) or plain text, in the form teachers already type:

```
1. Full form of CPU?
A) Central Program Unit
B) Central Processing Unit *
C) Control Panel Unit

2. Which key erases the letter before the cursor?
A) Delete
B) Backspace
Answer: B
Marks: 2
```

The correct option is marked with `*` (or a tick) or named on an `Answer:` line. `Marks:` and `Explanation:` lines are optional. Hindi option letters (क ख ग घ) and `उत्तर:` work too. The parser is `parseQuestionsText` (`packages/shared/src/tests/import-questions.ts`), with its cases in the test file beside it; the import is all or nothing.

A Word file is read in the app, not on a server (`docxToText`, `packages/shared/src/tests/docx-text.ts`, with the zip library `fflate`): its paragraphs become lines in the same box, where they are checked like pasted text and can be corrected before anything is added. Numbers and letters made by Word's numbering button are put back from the file's list settings (decimal, letters, roman, Hindi letters), and numbers saved as typed text and a tab ("1⇥…", which Pages and Google Docs write) become "1." and "A)". An old .doc file, or a file that is not Word, gets a message saying what to do.

## Not built

Pictures in questions, questions with several right answers, shuffling, a different time for each question of one test, negative marking, a notification when a test opens, tests limited to one course's students, a combined result (rank across all tests) for a series, refusing an older build of the app at a test that counts leaving, and blocking screenshots during a test. See the backlog (`TEST-*`).
