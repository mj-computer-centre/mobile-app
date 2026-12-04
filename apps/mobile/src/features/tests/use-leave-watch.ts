import { LeaveWatch, type LeaveWatchStatus, type TestAttempt } from '@mcc/shared';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { useKeepScreenOn } from '@/lib/platform/keep-screen-on';
import { readSubmitNote, writeSubmitNote } from '@/lib/submit-note';

import { leaveReports, type MyTestsResult } from './api';
import { rememberAttempt, testsKeys } from './hooks';

// Reports that could not be delivered are tried again this often, and with every new report.
const RETRY_EVERY_MS = 5_000;

/**
 * One watch for an attempt for as long as the app runs. The test's screen can close and open
 * again, and a double tap can open it twice; each time it is the same watch, so the reports it
 * could not deliver are still there, in order, and two screens are never taken for two visits.
 */
const watches = new Map<string, LeaveWatch>();

function watchFor(attempt: TestAttempt, queryClient: QueryClient): LeaveWatch | null {
  if (attempt.leavesAllowed === null) return null;
  const known = watches.get(attempt.id);
  if (known) return known;

  // The app was shut while this attempt's Submit was on its way: carry on with that visit.
  const note = readSubmitNote();
  if (note) writeSubmitNote(null);
  const watch = new LeaveWatch({
    leavesAllowed: attempt.leavesAllowed,
    transport: leaveReports(attempt),
    newVisit: randomUUID,
    now: Date.now,
    firstVisit: note?.attemptId === attempt.id ? note.visit : null,
    // The list of tests learns that the attempt is over, as after Submit; the screen that owns
    // the runner then leaves for the result.
    onSubmitted: (submitted) => {
      rememberAttempt(queryClient, submitted);
      void queryClient.invalidateQueries({ queryKey: testsKeys.all });
    },
  });
  watches.set(attempt.id, watch);
  return watch;
}

let ticker: ReturnType<typeof setInterval> | null = null;

/**
 * Sends what is still waiting, every few seconds, for as long as anything is: a report that
 * could not be delivered while the test's screen was open is not given up when it closes.
 */
function keepDelivering(): void {
  if (ticker) return;
  ticker = setInterval(() => {
    let waiting = false;
    for (const watch of watches.values()) {
      watch.retry();
      // A watch that has given up (its attempt is gone) is not a reason to keep going.
      waiting ||= watch.pending && !watch.getStatus().givenUp;
    }
    if (!waiting && ticker) {
      clearInterval(ticker);
      ticker = null;
    }
  }, RETRY_EVERY_MS);
}

/** Whether this attempt is still the one being taken, as far as the list of tests knows. */
function stillRunning(queryClient: QueryClient, testId: string, attemptId: string): boolean {
  const cached = queryClient
    .getQueryData<MyTestsResult>(testsKeys.mine)
    ?.tests.find((test) => test.id === testId)?.attempt;
  return cached?.id === attemptId && cached.submittedAt === null;
}

const noListener = () => () => undefined;
const noStatus = () => null;

/**
 * Watches a student stay in a test that counts leaving (docs/architecture/tests.md, "Leaving a
 * test"). Leaving is the app going to the background on a phone, or its page being hidden on
 * the website (another tab, a minimised window); the test's screen being closed with the test
 * still running counts too. The database is told each time and decides what follows. `watch`
 * is null for an attempt whose rule is off: nothing is watched and nothing is reported.
 *
 * `submitting`: the student's Submit is on its way. Nothing is reported meanwhile (the runner
 * pauses the watch), and a note on the device says so, in case the app is shut before the
 * answer comes.
 *
 * The screen is kept on meanwhile, so that a phone locking itself is never taken for leaving;
 * `screenStaysOn` is false when a browser will not do that.
 */
export function useLeaveWatch(
  attempt: TestAttempt,
  submitting: boolean,
): {
  watch: LeaveWatch | null;
  status: LeaveWatchStatus | null;
  screenStaysOn: boolean | null;
} {
  const queryClient = useQueryClient();
  const { id: attemptId, testId } = attempt;
  const [watch] = useState(() => watchFor(attempt, queryClient));
  const status = useSyncExternalStore(
    watch?.subscribe ?? noListener,
    watch?.getStatus ?? noStatus,
    watch?.getStatus ?? noStatus,
  );
  const screenStaysOn = useKeepScreenOn(watch !== null);

  useEffect(() => {
    if (!watch) return undefined;
    watch.start();
    // Only "background" is leaving. On an iPhone "inactive" is a glance at the notifications.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') watch.comeBack();
      else if (state === 'background') watch.leave();
    });
    const timer = setInterval(() => watch.retry(), RETRY_EVERY_MS);
    return () => {
      subscription.remove();
      clearInterval(timer);
      // The screen closing is the student leaving only if the test is still theirs to take:
      // not when the centre took it down, or the attempt was ended from somewhere else.
      watch.stop(stillRunning(queryClient, testId, attemptId));
      keepDelivering();
    };
  }, [watch, queryClient, testId, attemptId]);

  const visit = watch?.visitId ?? null;
  useEffect(() => {
    if (!submitting || visit === null) return undefined;
    writeSubmitNote({ attemptId, visit });
    return () => writeSubmitNote(null);
  }, [submitting, visit, attemptId]);

  return { watch, status, screenStaysOn };
}
