# Tests: how they work

A test is a set of multiple-choice questions that students answer against a clock. The owner or staff create it in Admin → Tests; students take it in the Tests tab of the app or on the website. This page is the behaviour; the tables are in [data-model.md](data-model.md).

## The rules

| Rule                  | What happens                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Window                | Every test has an opening and a closing time. A student can start any time in between.                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Time allowed          | Starting sets the student's deadline: the test's minutes from now, or the closing time if that comes first. So everyone is finished when the test closes, and the owner can look at results straight away.                                                                                                                                                                                                                                                                                                                                                   |
| One attempt           | A student takes a test once, unless it allows retakes (below). Closing the app does not stop the clock; opening the test again carries on with the same attempt and the answers saved so far.                                                                                                                                                                                                                                                                                                                                                                |
| Retakes               | A switch on the test form, "Let students retake it" (off by default; staff can change it any time). While the test is open, a student who has finished can take it again as many times as they like: each retake is a new attempt with the full minutes (or until closing). Every attempt is kept; the best one counts in their score, the results, the rank and test series. Retakes stop at the closing time, before the answers are shown, and a late attempt cannot be retaken. Switching retakes off stops further retakes and keeps the attempts made. |
| Missed tests ("late") | If the owner switches on "Let students who missed it take it later", a student who did not take the test in its window can still start it afterwards. They get the full minutes and the attempt is marked late. The switch can be turned on after the test has ended (Admin → Tests → the test → Results).                                                                                                                                                                                                                                                   |
| Time over             | Answers are refused 60 seconds after the deadline (the minute covers a slow connection on the last answer). An attempt whose deadline has passed counts as finished even if the student never pressed Submit.                                                                                                                                                                                                                                                                                                                                                |
| Score                 | Shown to the student as soon as their attempt is finished: the sum of the marks of correctly answered questions. No negative marking.                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Rank                  | Shown once the test window has ended, among students who took it in time, by each student's best attempt. Best score first; a faster finish breaks a tie. Late attempts have no rank.                                                                                                                                                                                                                                                                                                                                                                        |
| Seeing the answers    | After the window has ended, and only if the test has "Show students the correct answers" on. While other students can still take the test, nobody sees the key.                                                                                                                                                                                                                                                                                                                                                                                              |
| Starting afresh       | Staff can delete all of one student's attempts at a test from the results ("Let this student take the test again"), for a dead phone or no internet.                                                                                                                                                                                                                                                                                                                                                                                                         |
| Drafts                | A test is a draft until "Show to students" is on. Staff can try a draft themselves.                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

Question limits: two to six options, one correct; 1 to 100 marks; up to 200 questions a test.

## Where the rules are enforced

In the database, not in the app. `start_test`, `save_test_answers` and `submit_test` (`supabase/migrations/20261128000200_tests_access.sql`) check the server's clock, so a phone with the wrong time or a modified app cannot start early, answer after time is up, or take a test twice. `start_test` never makes a second attempt; a retake is asked for with `retake_test` (`supabase/migrations/20261202000100_test_retakes.sql`), which refuses unless the test allows retakes and is open (`mcc:retake_not_allowed`, `mcc:retake_closed`), so older builds of the app cannot retake by accident. `start_test` also refuses a student who has not given their mobile number (`mcc:mobile_required`). Row-level security keeps questions from students until they have started, and the answer key from students always: they receive it only through `test_attempt_review`, which returns nothing until the window has ended.

`supabase/tests/05_tests_taking.test.sql`, `06_tests_admin.test.sql` and `17_test_retakes.test.sql` hold these rules down, one check per row of the table above.

## In the app

- **Phase.** `testPhase` (`packages/shared/src/tests/status.ts`) turns a test and the student's attempt into one of `upcoming`, `open`, `in_progress`, `finished`, `late_open`, `missed`. Every screen draws from it.
- **The clock.** `my_tests` returns the server's time. The app keeps the difference from the phone's clock (`serverClockOffset`) and counts down against server time (`useServerNow`), so a wrong phone clock neither shortens nor lengthens a test.
- **Saving answers.** Each choice is saved as it is made. A save that fails (no signal) is retried, and Submit sends every answer again, so nothing depends on each small save getting through. When the clock reaches zero the app submits by itself.
- **Scores are computed, not stored.** `private.attempt_marks` joins answers to the key when a result is read. Fixing a wrong key in the editor re-marks everyone at once.
- **Personal data.** Attempts and scores are fetched under `['tests', …]` query keys, which are never written to the on-device cache.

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

Pictures in questions, questions with several right answers, shuffling, negative marking, a notification when a test opens, tests limited to one course's students, and a combined result (rank across all tests) for a series. See the backlog (`TEST-*`).
