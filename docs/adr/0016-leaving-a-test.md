# 0016 — Leaving a test: the app reports, the database counts

**Status:** Accepted, 4 Dec 2026.

## Context

The owner asked that a test be submitted by itself when a student minimises the app during it, and that the student be flagged in the results. Three things were chosen with it: the rule is set per test (nothing, one warning and then submit, or submit at once); it also holds on the website, where leaving is switching tab or minimising the browser; and students still on a build of the app from before the rule may take the test, marked as not watched.

Three facts shaped the design:

- Only the app can see that it went to the background. The database cannot. Yet tests are timed and marked by the database ([ADR 0009](0009-tests-timed-and-marked-in-the-database.md)), and a consequence as heavy as ending a student's test must not be decided by a phone.
- Students are on poor connections. A report of leaving can be lost, arrive twice, or arrive minutes late. A leave counted twice would end a test wrongly; a leave that waits for the network would let a student carry on in the meantime.
- Builds 11 and older are installed on students' phones and know nothing about any of this.

## Decision

- **The rule is a number on the test**: `tests.leaves_allowed`, how many times a student may leave before the test is submitted. Null is "not watched", 1 is one warning, 0 is none. Each attempt copies it when it starts (a trigger, so every path that makes an attempt gets it), and keeps it: changing a test's rule never changes the rules of a test someone is already taking.
- **The app reports, the database counts and decides.** `leave_test_attempt` (with the answers on the screen) and `enter_test_attempt` are the only way the counters change. The database submits the attempt when `leave_count` passes `leaves_allowed`, sets `ended_for_leaving`, and marks the answers as it always does.
- **Visits make reports safe to repeat.** Each unbroken stay in the test has an id the app makes up; a new one starts every time the student comes in. The database remembers every visit it has seen: a leave is counted only for the current visit and only once, and a visit seen before is never taken for a new one. So the app can send a report as often as it takes, and a copy that arrives late changes nothing.
- **Reports are dated, not timed by their arrival.** Each one says how many seconds ago it happened. What counts is whether the test was running then: a string of leaves and returns delivered after the deadline is counted as it would have been in time; a running attempt is submitted, a finished one is only marked; nothing that happened after the test was over is counted. The answers that travel with a leave are kept only when that leave ends a running test, so a late report cannot undo answers saved since.
- **A leave nobody reported still counts.** If a student comes in on a new visit while the last one was never closed (the app was shut, the page reloaded, the test opened on a second phone), the database counts a leave then.
- **One watch for an attempt on a device.** The reports wait in one queue for as long as the app runs and are delivered in order (`LeaveWatch`, in `@mcc/shared`), however often the test's screen closes and opens; two screens showing the same test share it. A request that gets no answer in 15 seconds is abandoned and sent again.
- **The app stops the student on what it knows.** When the leaves this device has seen are more than the rule allows, the test is over on the screen at once, with or without a connection; the database confirms when the report arrives. This is the same shape as the clock: the app counts down, the database refuses late answers. If the database ever counted fewer leaves than the device, the database is right and the test goes on.
- **Older builds are let in and marked.** They call `start_test` as before, never start a visit, and their attempts show as "Not watched: older app" in the results.
- **The screen stays on** during a watched test (`expo-keep-awake`), so a phone locking itself while a student reads is never taken for leaving. There is no "Leave for now" on a watched test, and Back offers to submit.

## Consequences

- This is a deterrent for ordinary students, not a lock. It sees the app or the page go away. It cannot see a second phone, a book, another window beside the browser, or a split screen on Android, and someone who rewrites the app can stop it reporting. The docs and the owner are told so.
- A phone call answered, an alarm, or a dead battery during a "submit at once" test ends it. Staff can let the student take the test again from the results; "warn once" is the gentler setting and the one recommended to the owner.
- A leave with no connection is counted when the connection is back. If the app is shut before then, the reports it held are lost, and the leaves reach the database as one when the student comes in again.
- Reporting stops once the student has pressed Submit or the time is up. A student who submits on a poor connection and puts the phone down is not marked, also when the app is shut before the submit is answered (a note on the device, two ids and no answers, lets the next opening carry on with the same visit); the price is that a leave during a submit that then fails is not counted.
- A screen that closes by no doing of the student's (the centre unpublished the test, or the attempt was ended from elsewhere) is not a leave.
- Leaving is recorded only for tests that count it: a test with the rule off stores no visits and no counts. The privacy policy says what is recorded and who sees it.
- The whole behaviour is held down in two places: the database's rules in `supabase/tests/21_test_leaving.test.sql`, and the app's queue and its ordering in `packages/shared/src/tests/leave-watch.test.ts` and `leave-watch-screens.test.ts`, against an in-memory copy of the same rules, clock included, and in `leave-watch-random.test.ts`, which plays thousands of made-up sequences and checks that no leave is ever counted that nobody made. Two independent reviews shaped it. The first found that a double tap could open the test twice and count a leave nobody made, that a late report could undo newer answers, and that a request that hung could hold up everything behind it. The second, after those were fixed, found that reports delivered after the deadline were only half counted, that a leftover report from an earlier attempt could close a retake's screen, and that shutting the app during a submit or unpublishing a test could be taken for leaving. Each has a test now.
- Refusing older builds at a watched test, and blocking screenshots, are later stories (TEST-20, TEST-21).
