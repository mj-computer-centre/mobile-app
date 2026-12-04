/**
 * Watching a student stay in a test. The app tells this when it goes to the background and when
 * it comes back; this tells the database (`leave_test_attempt`, `enter_test_attempt`), and
 * tells the screen what to show meanwhile: the test, a warning, or that the test is over.
 *
 * The database counts the leaves and decides when they end the test. What happens here is
 * about a poor connection: every report waits in a queue until it has been delivered, in order,
 * so a leave is never lost and never counted twice; and a student who has left once too often
 * is stopped at once, on what this device knows, instead of carrying on until the report gets
 * through.
 *
 * There is one watch for an attempt for as long as the app runs, however many times the test's
 * screen opens and closes: each screen calls `start` when it appears and `stop` when it goes,
 * and whatever could not be delivered while one was open is kept for the next. Two screens
 * showing the same test (a double tap can open two) share the watch, and count as one.
 *
 * A plain object rather than React state, like the queue of answers: it changes from the app's
 * life-cycle events and from finished requests, and only its status is something to draw.
 */
import { toAppError, type ErrorCode } from '../errors';
import { tooManyLeaves } from './leaving';
import type { AnswerSheet, AttemptPresence, TestAttempt } from './types';

/**
 * The two database functions, already tied to one attempt. Each call must settle: a transport
 * gives up by itself (as a `network` failure) on a request that hangs, and the watch then sends
 * the report again. Both functions are safe to call twice with the same visit. `secondsAgo` is
 * how long ago the thing reported happened: a report can wait a long time for a connection,
 * and the database counts by when it happened, not by when it arrived.
 */
export interface LeaveWatchTransport {
  /** The student came into the test, on a new visit. `awaySeconds`: how long they were away. */
  enter(visit: string, awaySeconds: number | null, secondsAgo: number): Promise<AttemptPresence>;
  /**
   * The student left. `answers` is what they had chosen: the database keeps it only if this
   * leave ends the test.
   */
  leave(visit: string, answers: AnswerSheet, secondsAgo: number): Promise<AttemptPresence>;
}

export interface LeaveWatchStatus {
  /**
   * - present: the student is in the test.
   * - away: the app is in the background, its page is hidden, or the test's screen is closed.
   * - ended: they left once too often. The test is over; its answers are on their way.
   */
  phase: 'present' | 'away' | 'ended';
  /** Leaves so far, the ones the database has not heard of yet included. */
  leaveCount: number;
  /** The student is back from a leave that did not end the test, and has not been told yet. */
  warning: boolean;
  /** A report is on its way to the database. */
  sending: boolean;
  /** Why the last report did not arrive, when it did not. */
  failure: ErrorCode | null;
  /**
   * Trying again cannot deliver it: the attempt is gone (staff let the student start afresh),
   * or the student is signed out. The watch stops trying by itself until asked.
   */
  givenUp: boolean;
}

export interface LeaveWatchOptions {
  /** The attempt's rule: how many times the student may leave before the test is submitted. */
  leavesAllowed: number;
  transport: LeaveWatchTransport;
  /** A new id for a visit (a UUID). */
  newVisit: () => string;
  /** This device's clock, in milliseconds. */
  now: () => number;
  /**
   * The database says the attempt is submitted, for leaving or for any other reason. Called
   * again if a later report changes how it ended (a leave that arrives after the time ran out).
   */
  onSubmitted: (attempt: TestAttempt) => void;
  /**
   * The visit to carry on with, instead of a new one: the app was shut while the student's
   * Submit was on its way, and opening the test again is not coming back from a leave.
   */
  firstVisit?: string | null;
}

/** `at`: when it happened, by this device's clock. */
type Report =
  | { kind: 'enter'; visit: string; awaySeconds: number | null; at: number }
  | { kind: 'leave'; visit: string; answers: AnswerSheet; at: number };

// Sending the same report again cannot fix these, so the timer stops trying.
const NOT_WORTH_RETRYING: readonly ErrorCode[] = [
  'attempt_not_found',
  'not_signed_in',
  'demo_mode',
];

export class LeaveWatch {
  /** The attempt's rule: how many times the student may leave before the test is submitted. */
  readonly leavesAllowed: number;

  private readonly queue: Report[] = [];
  /** The visit the student is on, or was on when they left; null before the first. */
  private visit: string | null = null;
  /** Leaves the database has counted, as of its last answer. */
  private confirmed = 0;
  private answers: AnswerSheet = {};
  private leftAt: number | null = null;
  private pumping = false;
  private paused = false;
  /** How many screens show the test: `start` adds one, `stop` takes one away. */
  private screens = 0;
  /** The test is on the screen: from the first `start` until the last screen has gone. */
  private watching = false;
  /**
   * The database says the attempt is submitted: nothing new is watched. Reports made before
   * that are still delivered, because the database counts them by when they happened.
   */
  private finished = false;
  /** How the database last said it ended, to tell the app when that changes. */
  private endedForLeaving = false;
  private status: LeaveWatchStatus = {
    phase: 'present',
    leaveCount: 0,
    warning: false,
    sending: false,
    failure: null,
    givenUp: false,
  };
  private readonly listeners = new Set<() => void>();

  constructor(private readonly options: LeaveWatchOptions) {
    this.leavesAllowed = options.leavesAllowed;
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly getStatus = (): LeaveWatchStatus => this.status;

  /** The visit the student is on, or was on when they left; null before the first. */
  get visitId(): string | null {
    return this.visit;
  }

  /** Reports are waiting to be delivered. */
  get pending(): boolean {
    return this.queue.length > 0;
  }

  /**
   * A screen shows the test. The first time, the first visit begins. After the screen was
   * closed, which counted as leaving, this is the student coming back. After a close that did
   * not count (the test was being submitted), the visit simply goes on.
   */
  start(): void {
    this.screens += 1;
    if (this.finished || this.watching) return;
    this.watching = true;
    if (this.visit === null) this.beginVisit(null, false, this.options.firstVisit ?? null);
    else if (this.status.phase === 'away') this.comeBack();
    else void this.pump();
  }

  /**
   * A screen that showed the test is gone. When it was the last one and the test was still
   * running, the student has left: the page was closed, or they went somewhere else in the
   * app. The database is told if it can be reached; what cannot be delivered now waits for the
   * next `start`, and failing that, the next visit shows the database that this one was never
   * ended.
   *
   * `counts` is false when the screen went by no doing of the student's (the centre took the
   * test down while they were in it): then nothing is reported, and the visit goes on if the
   * screen comes back.
   */
  stop(counts = true): void {
    this.screens = Math.max(0, this.screens - 1);
    // Not at once: a screen that is taken down and put straight back has not been left.
    void Promise.resolve().then(() => {
      if (this.screens > 0 || !this.watching) return;
      if (counts) this.leave();
      this.watching = false;
      void this.pump();
    });
  }

  /** What the student has chosen so far, to send along if they leave. */
  noteAnswers(answers: AnswerSheet): void {
    this.answers = answers;
  }

  /**
   * While paused, leaving is not reported: the student has pressed Submit, or their time is up,
   * and the test is ending anyway. A student who presses Submit and puts the phone down has not
   * left the test, even if a poor connection then fails the submit.
   */
  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  /** The app went to the background, or its page was hidden. */
  leave(): void {
    if (this.finished || !this.watching || this.paused) return;
    if (this.status.phase !== 'present' || this.visit === null) return;
    this.leftAt = this.options.now();
    this.queue.push({ kind: 'leave', visit: this.visit, answers: this.answers, at: this.leftAt });
    this.update({ phase: 'away', warning: false });
    void this.pump();
  }

  /** The app is in front again. */
  comeBack(): void {
    if (this.finished || !this.watching || this.status.phase !== 'away') return;
    const awaySeconds =
      this.leftAt === null ? null : Math.round((this.options.now() - this.leftAt) / 1000);
    this.leftAt = null;
    if (tooManyLeaves(this.leavesAllowed, this.predicted())) {
      // One leave too many: the test is over, whether or not the report has arrived yet.
      this.update({ phase: 'ended' });
      void this.pump();
      return;
    }
    this.beginVisit(awaySeconds, true);
  }

  /** The student has read the warning. */
  dismissWarning(): void {
    if (this.status.warning) this.update({ warning: false });
  }

  /** Another try at delivering what is waiting. `byHand`: the student asked for it. */
  retry(byHand = false): void {
    if (byHand || !this.status.givenUp) void this.pump();
  }

  /** The student is in the test on a new visit. `warn`: they are back from a leave. */
  private beginVisit(awaySeconds: number | null, warn: boolean, visit?: string | null): void {
    this.visit = visit ?? this.options.newVisit();
    this.queue.push({ kind: 'enter', visit: this.visit, awaySeconds, at: this.options.now() });
    this.update({ phase: 'present', warning: warn });
    void this.pump();
  }

  /** Leaves counted by the database plus the ones still waiting to be reported. */
  private predicted(): number {
    return this.confirmed + this.queue.filter((report) => report.kind === 'leave').length;
  }

  /** Delivers the queue in order, one report at a time. A failure leaves the rest waiting. */
  private async pump(): Promise<void> {
    if (this.pumping) return;
    this.pumping = true;
    for (;;) {
      const report = this.queue[0];
      if (!report) break;
      this.update({ sending: true, failure: null, givenUp: false });
      // Rounded down, so that nothing is ever dated earlier than it happened: a leave made
      // just after the time ran out must not land just before it.
      const secondsAgo = Math.max(0, Math.floor((this.options.now() - report.at) / 1000));
      let presence: AttemptPresence;
      try {
        presence =
          report.kind === 'enter'
            ? await this.options.transport.enter(report.visit, report.awaySeconds, secondsAgo)
            : await this.options.transport.leave(report.visit, report.answers, secondsAgo);
      } catch (error) {
        const failure = toAppError(error).code;
        this.pumping = false;
        this.update({ sending: false, failure, givenUp: NOT_WORTH_RETRYING.includes(failure) });
        return;
      }
      this.queue.shift();
      this.accept(presence);
    }
    this.pumping = false;
    this.settle();
  }

  /** What the database said after a report. */
  private accept(presence: AttemptPresence): void {
    const known = this.status.leaveCount;
    this.confirmed = presence.leaveCount;
    if (presence.attempt.submittedAt !== null) {
      // The reports still waiting are delivered all the same: they happened before this.
      const news = !this.finished || presence.endedForLeaving !== this.endedForLeaving;
      this.finished = true;
      this.endedForLeaving = presence.endedForLeaving;
      this.update({
        phase: presence.endedForLeaving ? 'ended' : this.status.phase,
        warning: false,
      });
      if (news) this.options.onSubmitted(presence.attempt);
      return;
    }
    if (this.finished) return;
    if (this.status.phase !== 'present') return;
    if (tooManyLeaves(this.leavesAllowed, this.predicted())) {
      // The database had counted leaves this device did not know of (the app was closed during
      // the test), and with the ones still waiting they are too many: the test is over.
      this.update({ phase: 'ended', warning: false });
    } else if (this.confirmed > known) {
      // Fewer than too many: the student is told where they stand.
      this.update({ warning: true });
    }
  }

  /** Everything has been delivered. */
  private settle(): void {
    if (!this.finished && this.watching && this.status.phase === 'ended') {
      // This device counted one leave too many, and the database did not: it decides. The test
      // goes on, and the student is told they left.
      this.beginVisit(null, true);
      return;
    }
    this.update({ sending: false });
  }

  private update(change: Partial<LeaveWatchStatus>): void {
    const next = { ...this.status, ...change, leaveCount: this.predicted() };
    const same = (Object.keys(next) as (keyof LeaveWatchStatus)[]).every(
      (key) => next[key] === this.status[key],
    );
    if (same) return;
    this.status = next;
    for (const listener of this.listeners) listener();
  }
}
