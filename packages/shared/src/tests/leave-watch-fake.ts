// What the tests of LeaveWatch share: the database's side, in memory, and a watch wired to it.
// Not part of the package's public API.
import { AppError, type ErrorCode } from '../errors';
import { LeaveWatch, type LeaveWatchTransport } from './leave-watch';
import type { AnswerSheet, AttemptPresence, TestAttempt } from './types';

/** The attempt's time, in seconds from its start: thirty minutes. */
export const DEADLINE = 1800;

/**
 * The database's side, in memory: enter_test_attempt and leave_test_attempt as they are written
 * in supabase/migrations/20261204000100_test_leaving.sql, clock included, line for line. The
 * real functions are checked in supabase/tests/21_test_leaving.test.sql; when one of them
 * changes, this copy changes with it.
 */
export class FakeDatabase implements LeaveWatchTransport {
  leaveCount = 0;
  visit: string | null = null;
  /** Every visit seen, so a report that arrives again changes nothing. */
  seen = new Set<string>();
  /** When the student left, after a leave that was reported; null once they are back. */
  awaySince: number | null = null;
  awaySeconds = 0;
  submittedAt: number | null = null;
  endedForLeaving = false;
  answers: AnswerSheet = {};
  /** Every report that arrived, in order. */
  arrived: string[] = [];
  /** How long ago each leave said it happened, in seconds. */
  ages: number[] = [];
  /** While set, reports fail with this code before reaching the database. */
  failure: ErrorCode | null = null;
  /** While set, reports wait here: a slow connection. */
  private gate: Promise<void> | null = null;
  private openGate: (() => void) | null = null;

  constructor(
    private readonly leavesAllowed: number,
    /** Seconds since the attempt started. */
    private readonly clock: () => number,
  ) {}

  get submitted(): boolean {
    return this.submittedAt !== null;
  }

  hold(): void {
    this.gate = new Promise((resolve) => {
      this.openGate = resolve;
    });
  }

  release(): void {
    this.openGate?.();
    this.gate = null;
  }

  /** submit_test: the student's own Submit, or the app's when the time is up. */
  submit(): void {
    this.submittedAt ??= Math.min(this.clock(), DEADLINE);
  }

  private async travel(): Promise<void> {
    if (this.gate) await this.gate;
    if (this.failure) throw new AppError(this.failure);
  }

  private presence(): AttemptPresence {
    const attempt: TestAttempt = {
      id: 'attempt',
      testId: 'test',
      startedAt: '2026-12-04T10:00:00Z',
      deadlineAt: '2026-12-04T10:30:00Z',
      submittedAt: this.submitted ? '2026-12-04T10:10:00Z' : null,
      isLate: false,
      attemptNumber: 1,
      leavesAllowed: this.leavesAllowed,
      questionSeconds: null,
    };
    return { attempt, leaveCount: this.leaveCount, endedForLeaving: this.endedForLeaving };
  }

  /** When the attempt ended, or will: submitted, or out of time. */
  private end(): number {
    return Math.min(this.submittedAt ?? Infinity, DEADLINE);
  }

  /** private.count_test_leave */
  private count(leftAt: number | null): void {
    this.leaveCount += 1;
    this.awaySince = leftAt;
    if (this.leaveCount > this.leavesAllowed) {
      this.endedForLeaving = true;
      this.submittedAt ??= Math.min(this.clock(), DEADLINE);
    }
  }

  async enter(
    visit: string,
    awaySeconds: number | null,
    secondsAgo: number,
  ): Promise<AttemptPresence> {
    await this.travel();
    this.arrived.push(`enter ${visit}`);
    const at = Math.max(0, this.clock() - secondsAgo);
    if (this.seen.has(visit) || at >= this.end()) return this.presence();
    let away = 0;
    if (this.awaySince !== null) {
      away = Math.min(awaySeconds ?? Infinity, Math.round(at - this.awaySince));
    } else if (this.visit !== null) {
      this.count(null);
      away = awaySeconds ?? 0;
    }
    this.visit = visit;
    this.seen.add(visit);
    this.awaySince = null;
    this.awaySeconds = Math.min(this.awaySeconds + Math.max(0, away), Math.round(at));
    return this.presence();
  }

  async leave(visit: string, answers: AnswerSheet, secondsAgo: number): Promise<AttemptPresence> {
    await this.travel();
    this.arrived.push(`leave ${visit}`);
    this.ages.push(secondsAgo);
    if (this.awaySince !== null || this.visit !== visit) return this.presence();
    const leftAt = Math.max(0, this.clock() - secondsAgo);
    if (leftAt >= this.end()) return this.presence();
    // The sheet is kept only when this leave ends a test that is still running.
    const ends = this.leaveCount + 1 > this.leavesAllowed;
    if (ends && !this.submitted && this.clock() <= DEADLINE + 60) {
      this.answers = { ...this.answers, ...answers };
    }
    this.count(leftAt);
    return this.presence();
  }
}

/** Lets every request that can finish, finish. */
export const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export function watching(leavesAllowed: number, options: { firstVisit?: string } = {}) {
  let visits = 0;
  let clock = 0;
  const database = new FakeDatabase(leavesAllowed, () => clock / 1000);
  const submitted: TestAttempt[] = [];
  const watch = new LeaveWatch({
    leavesAllowed,
    transport: database,
    newVisit: () => `v${++visits}`,
    now: () => clock,
    onSubmitted: (attempt) => submitted.push(attempt),
    ...options,
  });
  return {
    watch,
    database,
    submitted,
    /** Time passes, for the phone and for the database alike. */
    wait: (seconds: number) => {
      clock += seconds * 1000;
    },
  };
}
