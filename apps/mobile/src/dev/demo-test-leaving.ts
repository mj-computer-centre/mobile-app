// Leaving a test in the dev-bypass mode (see src/lib/dev-bypass.ts), where there is no database
// to count: each demo attempt is held here and follows the rules of enter_test_attempt and
// leave_test_attempt (supabase/migrations/20261204000100_test_leaving.sql), so the warning and
// the "submitted because you left" screens can be seen. Development only; never in a release.
import type { AttemptPresence, LeaveWatchTransport, TestAttempt } from '@mcc/shared';

interface Counted {
  leaveCount: number;
  visit: string | null;
  seen: Set<string>;
  away: boolean;
  submittedAt: string | null;
}

/** Kept for as long as the page is open, so going back to the test shows what was counted. */
const counted = new Map<string, Counted>();

export function demoLeaveReports(attempt: TestAttempt): LeaveWatchTransport {
  const allowed = attempt.leavesAllowed ?? Infinity;
  const state = counted.get(attempt.id) ?? {
    leaveCount: 0,
    visit: null,
    seen: new Set<string>(),
    away: false,
    submittedAt: null,
  };
  counted.set(attempt.id, state);

  const count = (away: boolean) => {
    state.leaveCount += 1;
    state.away = away;
    if (state.leaveCount > allowed) state.submittedAt = new Date().toISOString();
  };
  // A moment's wait, as a request would take; longer when the test has just been submitted, so
  // that the screen which says so can be read.
  const answer = async (): Promise<AttemptPresence> => {
    await new Promise((resolve) => setTimeout(resolve, state.submittedAt === null ? 300 : 2500));
    return {
      attempt: { ...attempt, submittedAt: state.submittedAt },
      leaveCount: state.leaveCount,
      endedForLeaving: state.submittedAt !== null,
    };
  };

  return {
    enter: (visit) => {
      if (state.submittedAt === null && !state.seen.has(visit)) {
        if (state.away) state.away = false;
        else if (state.visit !== null) count(false);
        state.visit = visit;
        state.seen.add(visit);
      }
      return answer();
    },
    leave: (visit) => {
      if (state.submittedAt === null && !state.away && state.visit === visit) count(true);
      return answer();
    },
  };
}
