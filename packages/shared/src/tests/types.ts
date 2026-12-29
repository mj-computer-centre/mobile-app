/** What the test screens work with. Repositories map database rows into these (mappers.ts). */

export interface TestInfo {
  id: string;
  title: string;
  /** Instructions students read before starting. */
  description: string;
  courseId: string | null;
  courseTitle: string | null;
  durationMinutes: number;
  /** ISO timestamps. A student can start between them. */
  startsAt: string;
  endsAt: string;
  /** Students who missed the window may still take the test (marked late). */
  allowLate: boolean;
  /** Students may see the correct answers after the window ends. */
  showReview: boolean;
  /** Students may take the test again while it is open; their best attempt counts. */
  allowRetake: boolean;
  /**
   * What happens when a student leaves the test (another app or tab, the home screen, a locked
   * phone): how many times they may before it is submitted. 1 is one warning, 0 is none; null
   * means leaving is not watched. See tests/leaving.ts.
   */
  leavesAllowed: number | null;
  /**
   * The seconds each question gets, one question at a time (tests/question-timer.ts); null for
   * one clock for the whole test.
   */
  questionSeconds: number | null;
  passPercent: number | null;
  questionCount: number;
  totalMarks: number;
}

export interface TestAttempt {
  id: string;
  testId: string;
  startedAt: string;
  /** When this student's time runs out. */
  deadlineAt: string;
  submittedAt: string | null;
  isLate: boolean;
  /** 1 for the first attempt; retakes count up. */
  attemptNumber: number;
  /**
   * The leaving rule this attempt started under. It stays the same when staff change the
   * test's rule afterwards. Null: leaving is not watched for this attempt.
   */
  leavesAllowed: number | null;
  /**
   * The time each question had when this attempt started: its questions come one at a time,
   * from the database. Null for one clock for the whole test.
   */
  questionSeconds: number | null;
}

/**
 * A watched attempt as the database answers when the app reports that the student came in or
 * left: the attempt (submitted, when that leave was one too many) and what has been counted.
 */
export interface AttemptPresence {
  attempt: TestAttempt;
  leaveCount: number;
  /** The database submitted the attempt because the student left more often than allowed. */
  endedForLeaving: boolean;
}

/**
 * A test as one student sees it: with their newest attempt and, once that is finished, its
 * score; and, when they have retaken it, how many attempts and their best score.
 */
export interface MyTest extends TestInfo {
  attempt: TestAttempt | null;
  score: number | null;
  /** 0 before the first attempt. */
  attemptCount: number;
  /** The best score of their finished attempts: the one that counts. */
  bestScore: number | null;
}

/**
 * Where a test stands for one student.
 * - upcoming: the window has not opened.
 * - open: the window is open and they have not started.
 * - in_progress: they started and their time is still running.
 * - finished: they submitted, or their time ran out.
 * - late_open: the window is over, they did not take it, and late attempts are allowed.
 * - missed: the window is over, they did not take it, and it cannot be taken late.
 */
export type TestPhase = 'upcoming' | 'open' | 'in_progress' | 'finished' | 'late_open' | 'missed';

/** A question as a student answers it: no correct answer. */
export interface TestQuestion {
  id: string;
  position: number;
  prompt: string;
  options: string[];
  marks: number;
}

/** A question as staff edit it. */
export interface TestQuestionWithKey extends TestQuestion {
  correctOption: number;
  explanation: string;
}

/** Selected option per question id. A question the student skipped has no entry. */
export type AnswerSheet = Record<string, number>;

export interface AttemptSummary {
  attemptId: string;
  testId: string;
  userId: string;
  startedAt: string;
  deadlineAt: string;
  submittedAt: string | null;
  isFinished: boolean;
  isLate: boolean;
  /** Null until the attempt is finished. */
  score: number | null;
  correctCount: number | null;
  totalMarks: number;
  answeredCount: number;
  questionCount: number;
  timeTakenSeconds: number;
  /** Place among students who took the test in time; null until the window ends, and for late attempts. */
  rank: number | null;
  rankOutOf: number | null;
  reviewAvailable: boolean;
  attemptNumber: number;
  attemptCount: number;
  /** The student's best finished score at this test, whichever attempt this is. */
  bestScore: number | null;
  /** The leaving rule the attempt was taken under; null when leaving was not watched. */
  leavesAllowed: number | null;
  /** How many times the student left the test. */
  leaveCount: number;
  /** Seconds they were away in all. */
  awaySeconds: number;
  /** The test was submitted because they left more often than its rule allows. */
  endedForLeaving: boolean;
  /** False when the attempt was taken in an app that does not report leaving (an older build). */
  watched: boolean;
}

export interface ReviewQuestion extends TestQuestion {
  selectedOption: number | null;
  /** Null only if staff deleted the key, which the staff functions never do. */
  correctOption: number | null;
  explanation: string;
}

/** One row of the staff results list. */
export interface TestResult {
  attemptId: string;
  userId: string;
  fullName: string | null;
  email: string | null;
  phone: string | null;
  startedAt: string;
  submittedAt: string | null;
  isFinished: boolean;
  isLate: boolean;
  score: number;
  correctCount: number;
  answeredCount: number;
  timeTakenSeconds: number;
  /** How many times the student took it; the row is their best attempt. */
  attemptCount: number;
  /** The next five describe that best attempt, as on AttemptSummary. */
  leavesAllowed: number | null;
  leaveCount: number;
  awaySeconds: number;
  endedForLeaving: boolean;
  watched: boolean;
  /** How many of the student's attempts they left during, the best one included. */
  attemptsWithLeaves: number;
}

/** A test in the admin list, with counts. */
export interface AdminTest extends TestInfo {
  isPublished: boolean;
  /** Students who took it (not attempts: retakes are not counted twice). */
  attemptCount: number;
}

/** A test on the public website: titles and times only. */
export interface PublicTest {
  id: string;
  title: string;
  courseTitle: string | null;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  questionCount: number;
}
