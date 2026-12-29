// A test timed question by question in the dev-bypass mode (see src/lib/dev-bypass.ts), where
// there is no database to keep the time: the demo attempt is held here and follows the rules
// of current_test_question and next_test_question (supabase/migrations/
// 20261229000100_question_timer.sql), so the runner can be seen. Development only.
import type { TestAttempt, TimedQuestion } from '@mcc/shared';

import type { TimedQuestionRead, TimedQuestions } from '@/features/tests';

import { demoQuestions } from './demo-tests';

interface Held {
  index: number;
  startedAt: number;
  submittedAt: number | null;
  answers: Map<string, number>;
}

/** Kept while the page is open, so leaving the test and coming back carries on. */
const held = new Map<string, Held>();

export function demoTimedQuestions(attempt: TestAttempt): TimedQuestions {
  const seconds = attempt.questionSeconds ?? 30;
  const count = demoQuestions.length;
  const state = held.get(attempt.id) ?? {
    index: 0,
    startedAt: Date.parse(attempt.startedAt),
    submittedAt: null,
    answers: new Map<string, number>(),
  };
  held.set(attempt.id, state);

  // Where the clock has got to: each question after `index` starts `seconds` after the last.
  const place = (now: number) => {
    if (state.submittedAt !== null) return count;
    const steps = Math.max(0, Math.floor((now - state.startedAt) / (seconds * 1000)));
    return Math.min(count, state.index + steps);
  };

  const snapshot = (now: number): TimedQuestionRead => {
    const index = place(now);
    const question = demoQuestions[index];
    const startedAt = state.startedAt + (index - state.index) * seconds * 1000;
    const current: TimedQuestion = {
      attemptId: attempt.id,
      index,
      count,
      question: question
        ? {
            id: question.id,
            prompt: question.prompt,
            options: question.options,
            marks: question.marks,
          }
        : null,
      startedAt: question ? new Date(startedAt).toISOString() : null,
      endsAt: question ? new Date(startedAt + seconds * 1000).toISOString() : null,
      selected: question ? (state.answers.get(question.id) ?? null) : null,
      deadlineAt: new Date(state.startedAt + (count - state.index) * seconds * 1000).toISOString(),
      submittedAt: state.submittedAt === null ? null : new Date(state.submittedAt).toISOString(),
      serverNow: new Date(now).toISOString(),
    };
    return { current, clockOffsetMs: 0 };
  };

  // A moment's wait, as a request would take.
  const later = <T>(value: () => T) =>
    new Promise<T>((resolve) => setTimeout(() => resolve(value()), 250));

  return {
    current: () => later(() => snapshot(Date.now())),
    next: (fromIndex, answers) =>
      later(() => {
        const now = Date.now();
        const index = place(now);
        const question = demoQuestions[index];
        if (question && fromIndex === index) {
          const chosen = answers[question.id];
          if (typeof chosen === 'number') state.answers.set(question.id, chosen);
          if (index === count - 1) state.submittedAt = now;
          else {
            state.index = index + 1;
            state.startedAt = now;
          }
        }
        return snapshot(now);
      }),
  };
}
