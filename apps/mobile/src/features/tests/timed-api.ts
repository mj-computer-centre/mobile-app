import {
  AppError,
  serverClockOffset,
  toTimedQuestion,
  type Json,
  type TestAttempt,
  type TimedQuestion,
  type TimedQuestionRow,
} from '@mcc/shared';

import { demoTimedQuestions } from '@/dev/demo-timed-test';
import { run, runWithin } from '@/lib/data';
import { devBypass } from '@/lib/dev-bypass';
import { supabase } from '@/lib/supabase';

import type { AnswerChanges } from './api';

/** The question on screen, and the server's clock minus this device's when it was read. */
export interface TimedQuestionRead {
  current: TimedQuestion;
  clockOffsetMs: number;
}

/**
 * How the app takes a test whose questions come one at a time
 * (supabase/migrations/20261229000100_question_timer.sql). The database says which question is
 * on and until when, and moves on by its own clock; `next` moves on early, with the answer
 * chosen, and on the last question submits the test.
 */
export interface TimedQuestions {
  current: () => Promise<TimedQuestionRead>;
  next: (fromIndex: number, answers: AnswerChanges) => Promise<TimedQuestionRead>;
}

// A move with no answer after this long is abandoned and sent again. The database knows which
// question a press was for, so a press that got through after all moves on once.
const MOVE_TIMEOUT_MS = 15_000;

function read(rows: unknown, asked: number): TimedQuestionRead {
  const row = (rows as TimedQuestionRow[])[0];
  if (!row) throw new AppError('attempt_not_found');
  // The answer left the server about halfway between asking and receiving.
  const midpoint = (asked + Date.now()) / 2;
  return {
    current: toTimedQuestion(row),
    clockOffsetMs: serverClockOffset(row.server_now, midpoint),
  };
}

export function timedQuestions(attempt: TestAttempt): TimedQuestions {
  if (devBypass) return demoTimedQuestions(attempt);
  return {
    current: async () => {
      const asked = Date.now();
      return read(
        await run(supabase().rpc('current_test_question', { p_attempt_id: attempt.id })),
        asked,
      );
    },
    next: async (fromIndex, answers) => {
      const asked = Date.now();
      return read(
        await runWithin(MOVE_TIMEOUT_MS, (signal) =>
          supabase()
            .rpc('next_test_question', {
              p_attempt_id: attempt.id,
              p_from_index: fromIndex,
              p_answers: answers satisfies Json,
            })
            .abortSignal(signal),
        ),
        asked,
      );
    },
  };
}
