# 0020. A time for each question: kept by the database, worked out from the clock

Date: 2026-12-29. Status: accepted.

## Context

The owner asked for "a timer for each question in test, controllable while test creation: whether they want per question timer, and if then how much time (30 secs, 1 minute)". Until now a test had one clock ([ADR 0009](0009-tests-timed-and-marked-in-the-database.md)): the database sets each student's deadline, refuses answers after it, and the app only shows the time. A student can move between the questions freely.

A time for each question only means something if a student cannot see a question before its turn, cannot answer it after its time, and cannot go back. All three have to hold against a phone that loses its signal, is switched off, has the wrong clock, or runs a modified app, as the whole-test clock does. And the students are on poor connections: a correct answer tapped in a question's last second must not be lost.

## Decision

1. **The rule is a number on the test, copied onto the attempt.** `tests.question_seconds` (10 to 600, null for the old clock). An attempt copies it, with the ids of the questions in order (`question_ids`), when it starts: a trigger on `test_attempts`, so `start_test` and `retake_test` both do it, as the leaving rule is copied ([ADR 0016](0016-leaving-a-test.md)). Its deadline is the questions' time added up, or the closing time if sooner. A test changed afterwards changes only attempts started later.
2. **Where a student is, is worked out from the clock.** The attempt holds the question it was on (`question_index`) and when that one started (`question_started_at`); every later question starts `question_seconds` after the one before (`private.question_position`). So nothing has to run for the time to pass: a student whose phone is off is moved on all the same, and the next request finds them on the right question. Next is the only write: `next_test_question(attempt, from, answer)` starts the next question now if `from` is still the one on, and brings the deadline nearer. The `from` makes a press sent twice, or after the clock moved on, change nothing.
3. **Only the question on screen takes an answer.** Every way an answer reaches the database goes through `private.apply_test_answers`, so the narrowing is there, once: the question on, and for 10 seconds after its time ran out, that one (the tap in its last second). Not after Next: its answer went with the press, and a late copy of an older save must not change it. Other answers are dropped, not refused, so Submit (which sends every answer the app has) never fails for them.
4. **Questions are not read ahead.** While a timed attempt runs, the row-level security on `test_questions` gives the student nothing (`private.has_attempt`); `current_test_question` gives the one question that is on. After the attempt, reading is as for any test.
5. **Minutes follow the questions.** `duration_minutes` of a timed test is set by the database from its questions (triggers on `tests` and `test_questions`), so the lists, the website and the results, which show minutes, need no change.
6. **Older builds are refused, not let in.** They read the questions from the table and would find none, with the clock running. `start_test` and `retake_test` gain `p_can_time_questions` (default false), which newer builds send; without it a timed test does not start (`app_update_required`). This needed both functions dropped and made again; calls that name only `p_test_id` still match.

## Consequences

- Every rule of the old clock holds: the server's time, the closing time, retakes, late attempts, leaving, marking, the review, the leaderboards.
- A timed test needs the build that has `TimedTestRunner`. An older build shows "Something went wrong" (an error code it does not know) and starts nothing; the centre should post an "Update the app" notice the first time it uses a timed test.
- The 10 seconds of grace give a modified app up to 10 seconds more on a question. An honest app sends the answer the moment it is chosen, so most answers never need the grace.
- Each question costs one request (Next, or the next question when the time runs out), so a 20-question test is about 20 small requests: well inside the free plan.
- One time for every question of a test. A different time for each question would be a column on `test_questions` and the same arithmetic with a sum; not built.
- `supabase/tests/27_question_timer.test.sql` holds the rules, moving the attempt's clock back to let time pass (`now()` does not move inside a test).
