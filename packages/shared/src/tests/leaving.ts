/**
 * Leaving a test. A test can say what happens when a student leaves it while their time is
 * running: nothing, one warning and then it is submitted, or it is submitted the first time.
 * The database keeps the rule as "how many times a student may leave" (`leaves_allowed`), does
 * the counting and submits the test (docs/architecture/tests.md). This file names the rule and
 * holds the words every screen uses for it, so students and staff are told the same thing.
 */
import { formatTimeTaken } from '../datetime/format';
import type { AttemptSummary, TestResult } from './types';

/** The rule as staff choose it on the test form. */
export type LeaveRule = 'off' | 'warn' | 'strict';

export function leaveRule(leavesAllowed: number | null): LeaveRule {
  if (leavesAllowed === null) return 'off';
  return leavesAllowed > 0 ? 'warn' : 'strict';
}

export function leavesAllowedFor(rule: LeaveRule): number | null {
  if (rule === 'off') return null;
  return rule === 'warn' ? 1 : 0;
}

/** What counts as leaving, in the words students and staff read. */
export const WHAT_LEAVING_IS =
  'opening another app or tab, going to the home screen, or locking the phone';

/**
 * The three choices on the test form, in the order they are offered. The labels answer "If a
 * student leaves the test" and are short enough to sit three in a row on a phone.
 */
export const LEAVE_RULE_CHOICES: readonly {
  value: LeaveRule;
  label: string;
  description: string;
}[] = [
  {
    value: 'off',
    label: 'Nothing',
    description: 'Students can leave the test and come back to it while their time lasts.',
  },
  {
    value: 'warn',
    label: 'Warn once',
    description:
      'The first time a student leaves the test, they get a warning. The second time, their test is submitted as it is. The results show who left.',
  },
  {
    value: 'strict',
    label: 'Submit it',
    description:
      'The first time a student leaves the test, it is submitted as it is. The results show who left.',
  },
];

/** "once", "twice", "3 times". */
export function timesInWords(count: number): string {
  if (count === 1) return 'once';
  if (count === 2) return 'twice';
  return `${count} times`;
}

/** The rule as a student reads it before starting; null when leaving is not watched. */
export function leaveRuleLine(leavesAllowed: number | null): string | null {
  if (leavesAllowed === null) return null;
  const leaving = `Leaving it means ${WHAT_LEAVING_IS}.`;
  return leavesAllowed > 0
    ? `Stay in the test until you submit it. ${leaving} The first time you leave, you get a warning. The second time, your test is submitted as it is. The centre can see each time you leave.`
    : `Stay in the test until you submit it. ${leaving} If you leave, your test is submitted at once, as it is. The centre can see that you left.`;
}

/** One sentence for the question asked before the clock starts; empty when not watched. */
export function leaveStartWarning(leavesAllowed: number | null): string {
  if (leavesAllowed === null) return '';
  return leavesAllowed > 0
    ? 'Do not leave the test: the second time you leave, it is submitted.'
    : 'Do not leave the test: if you leave, it is submitted at once.';
}

/** The line that stays on the screen during a watched test. */
export function leaveReminder(leavesAllowed: number, leaveCount: number): string {
  if (leaveCount < leavesAllowed) {
    return 'Stay in the test. If you leave it, you get one warning. After that, your test is submitted.';
  }
  return leaveCount === 0
    ? 'Stay in the test. If you leave it, your test is submitted.'
    : 'Stay in the test. If you leave it again, your test is submitted.';
}

/** Added to the reminder where the screen cannot be kept on: some browsers will not do it. */
export const SCREEN_MAY_SWITCH_OFF =
  'This browser cannot keep the screen on: touch the screen now and then, because a screen that switches itself off counts as leaving.';

/** What a student is told when they come back from a leave that did not end the test. */
export function leaveWarning(leavesAllowed: number, leaveCount: number): string {
  const left = `You have left this test ${timesInWords(Math.max(1, leaveCount))}.`;
  return leaveCount >= leavesAllowed
    ? `${left} If you leave it again, it will be submitted at once with the answers you have chosen. The centre can see that you left.`
    : `${left} The centre can see each time you leave.`;
}

/**
 * Whether this many leaves are more than the rule allows, which ends the test. The database
 * decides (`leave_test_attempt`); the app asks the same question so a student cannot carry on
 * while the report of their last leave is still on its way.
 */
export function tooManyLeaves(leavesAllowed: number, leaveCount: number): boolean {
  return leaveCount > leavesAllowed;
}

type LeaveFacts = Pick<
  TestResult,
  'leavesAllowed' | 'leaveCount' | 'awaySeconds' | 'endedForLeaving' | 'watched'
>;

export type LeaveFlagKind = 'ended' | 'left' | 'not_watched' | 'left_in_another_attempt';

/** A short mark on a student's row in the results. */
export interface LeaveFlag {
  kind: LeaveFlagKind;
  label: string;
}

/**
 * The marks a student's row gets in the results: what happened in the attempt shown, and
 * whether they left in another of their attempts when the one shown is clean.
 */
export function leaveFlags(
  result: LeaveFacts & Pick<TestResult, 'attemptsWithLeaves'>,
): LeaveFlag[] {
  const flags: LeaveFlag[] = [];
  if (result.leavesAllowed !== null) {
    if (result.endedForLeaving) flags.push({ kind: 'ended', label: 'Submitted for leaving' });
    else if (result.leaveCount > 0) {
      flags.push({ kind: 'left', label: `Left ${timesInWords(result.leaveCount)}` });
    } else if (!result.watched) {
      flags.push({ kind: 'not_watched', label: 'Not watched: older app' });
    }
  }
  if (result.leaveCount === 0 && result.attemptsWithLeaves > 0) {
    flags.push({ kind: 'left_in_another_attempt', label: 'Left in another attempt' });
  }
  return flags;
}

/** The same in one phrase, for the results file; empty when leaving was not watched. */
export function leaveStatus(result: LeaveFacts): string {
  if (result.leavesAllowed === null) return '';
  if (result.endedForLeaving) return 'Submitted for leaving';
  if (result.leaveCount > 0) return 'Left and carried on';
  return result.watched ? 'Did not leave' : 'Not watched (older app)';
}

/** What staff read on one student's attempt; null when leaving was not watched. */
export function leaveReport(
  attempt: Pick<
    AttemptSummary,
    'leavesAllowed' | 'leaveCount' | 'awaySeconds' | 'endedForLeaving' | 'watched'
  >,
): { title: string; message: string; serious: boolean } | null {
  if (attempt.leavesAllowed === null) return null;
  if (attempt.leaveCount === 0) {
    return attempt.watched
      ? {
          title: 'Did not leave the test',
          message: 'The student stayed in the test from start to finish.',
          serious: false,
        }
      : {
          title: 'Not watched: older app',
          message:
            'This test was taken in an older version of the app, which does not report leaving. Ask the student to update the app from the Play Store before the next test.',
          serious: false,
        };
  }
  const times = `Left the test ${timesInWords(attempt.leaveCount)}`;
  const away =
    attempt.awaySeconds > 0 ? `, away for ${formatTimeTaken(attempt.awaySeconds)} in all` : '';
  return attempt.endedForLeaving
    ? {
        title: 'Submitted for leaving',
        message: `${times}${away}. The test was submitted when they left${attempt.leaveCount > 1 ? ' the last time' : ''}, with the answers they had chosen.`,
        serious: true,
      }
    : {
        title: times,
        message: `${times}${away}. They were warned and carried on with the test.`,
        serious: false,
      };
}

/** What a student reads on their own result; null when there is nothing to say. */
export function leaveNotice(
  summary: Pick<AttemptSummary, 'leavesAllowed' | 'leaveCount' | 'endedForLeaving'>,
): { title: string; message: string } | null {
  if (summary.leavesAllowed === null || summary.leaveCount === 0) return null;
  if (summary.endedForLeaving) {
    return {
      title: 'Submitted because you left the test',
      message:
        'This test does not let you leave it while your time is running. It was submitted with the answers you had chosen by then. If something went wrong, such as a phone call or a dead battery, tell the centre: they can let you take it again.',
    };
  }
  return {
    title: `You left this test ${timesInWords(summary.leaveCount)}`,
    message: 'You were warned and carried on. The centre can see this.',
  };
}
