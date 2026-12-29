/**
 * A time for each question. A test can give every question its own few seconds instead of one
 * clock for the whole test: the questions then come one at a time, in order, and when one's
 * time is up the next comes by itself. Nobody goes back.
 *
 * The database keeps the time (supabase/migrations/20261229000100_question_timer.sql): it says
 * which question a student is on, refuses answers to any other, and moves them on when the time
 * runs out even if their phone is off. This file names the choices on the test form, holds the
 * words students read about the rule, and maps the question the database sends.
 */
import type { TestAttempt } from './types';

/** The shortest and longest time a question can have (the check on tests.question_seconds). */
export const MIN_QUESTION_SECONDS = 10;
export const MAX_QUESTION_SECONDS = 600;

/** On the test form: "off" (one clock for the whole test), or the seconds, as text. */
export type QuestionTimerChoice = 'off' | `${number}`;

const PRESET_SECONDS = [15, 30, 45, 60, 90, 120, 180, 300] as const;

/** "30 seconds", "1 minute", "1 minute 30 seconds", "2 minutes". */
export function questionTimeInWords(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const minutePart = minutes === 1 ? '1 minute' : `${minutes} minutes`;
  const secondPart = rest === 1 ? '1 second' : `${rest} seconds`;
  if (minutes === 0) return secondPart;
  return rest === 0 ? minutePart : `${minutePart} ${secondPart}`;
}

/** The keys on the test form, "Off" first. A time saved some other way is offered too. */
export function questionTimerChoices(
  current: QuestionTimerChoice = 'off',
): readonly { value: QuestionTimerChoice; label: string }[] {
  const seconds: number[] = [...PRESET_SECONDS];
  const stored = questionSecondsFor(current);
  if (stored !== null && !seconds.includes(stored)) {
    seconds.push(stored);
    seconds.sort((a, b) => a - b);
  }
  return [
    { value: 'off', label: 'Off' },
    ...seconds.map((value) => ({
      value: String(value) as QuestionTimerChoice,
      label: questionTimeInWords(value),
    })),
  ];
}

export function questionTimerChoice(seconds: number | null): QuestionTimerChoice {
  return seconds === null ? 'off' : (String(seconds) as QuestionTimerChoice);
}

export function questionSecondsFor(choice: string): number | null {
  if (choice === 'off') return null;
  const seconds = Number(choice);
  return Number.isInteger(seconds) &&
    seconds >= MIN_QUESTION_SECONDS &&
    seconds <= MAX_QUESTION_SECONDS
    ? seconds
    : null;
}

/** How long a timed test lasts at most: every question's time, added up. */
export function timedTestSeconds(questionCount: number, questionSeconds: number): number {
  return questionCount * questionSeconds;
}

/** What students are told before they start, and while they answer. */
export function questionTimerRule(seconds: number): string {
  return `Each question has ${questionTimeInWords(seconds)}. The questions come one at a time: when a question’s time is up, the next one comes by itself. Press Next when you are done with one. You cannot go back to a question.`;
}

/** What the test form says about the choice. */
export function questionTimerHint(seconds: number | null, questionCount: number | null): string {
  if (seconds === null) {
    return 'Off: one clock for the whole test, and students can move between the questions.';
  }
  const total =
    questionCount && questionCount > 0
      ? ` With ${questionCount} question${questionCount === 1 ? '' : 's'} the test takes ${questionTimeInWords(timedTestSeconds(questionCount, seconds))} at most.`
      : '';
  return `Students see one question at a time, for ${questionTimeInWords(seconds)} each, and cannot go back. The minutes of the test are the questions’ time added up.${total} Students need the newest version of the app.`;
}

/** An attempt that takes its questions one at a time. */
export function isTimedByQuestion(attempt: Pick<TestAttempt, 'questionSeconds'>): boolean {
  return attempt.questionSeconds !== null;
}

/** The question a student is on in a timed attempt, as the database sends it. */
export interface TimedQuestion {
  attemptId: string;
  /** 0-based. Equal to `count` when the attempt is over. */
  index: number;
  count: number;
  /** Null when the attempt is over. */
  question: {
    id: string;
    prompt: string;
    options: string[];
    marks: number;
  } | null;
  startedAt: string | null;
  /** When this question's time runs out (the test's closing time, if that is sooner). */
  endsAt: string | null;
  /** What the student has chosen for it, as saved. */
  selected: number | null;
  /** When the whole attempt ends: the questions still to come, at their full time. */
  deadlineAt: string;
  submittedAt: string | null;
  serverNow: string;
}

/** A row of `current_test_question` or `next_test_question`. */
export interface TimedQuestionRow {
  attempt_id: string;
  question_index: number;
  question_count: number;
  question_started_at: string | null;
  question_ends_at: string | null;
  question_id: string | null;
  prompt: string | null;
  options: string[] | null;
  marks: number | null;
  selected_option: number | null;
  deadline_at: string;
  submitted_at: string | null;
  server_now: string;
}

export function toTimedQuestion(row: TimedQuestionRow): TimedQuestion {
  const question =
    row.question_id && row.prompt !== null && row.options
      ? { id: row.question_id, prompt: row.prompt, options: row.options, marks: row.marks ?? 1 }
      : null;
  return {
    attemptId: row.attempt_id,
    index: row.question_index,
    count: row.question_count,
    question,
    startedAt: row.question_started_at,
    endsAt: row.question_ends_at,
    selected: row.selected_option,
    deadlineAt: row.deadline_at,
    submittedAt: row.submitted_at,
    serverNow: row.server_now,
  };
}

/**
 * Over: submitted, past the last question, or out of time. A question that is missing while
 * the attempt runs (the centre deleted it meanwhile) is not the end: the student moves past it.
 */
export function timedAttemptIsOver(current: TimedQuestion): boolean {
  return current.index >= current.count;
}

/**
 * Whole seconds left on a question at `nowMs` (server time), never below zero. Rounded up, so
 * the clock shows 1 until the last moment and 0 only when the time is really up.
 */
export function secondsLeftOn(endsAt: string | null, nowMs: number): number {
  if (!endsAt) return 0;
  return Math.max(0, Math.ceil((Date.parse(endsAt) - nowMs) / 1000));
}
