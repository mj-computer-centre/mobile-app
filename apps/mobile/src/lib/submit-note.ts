import { authStorage } from './auth-storage';

const KEY = 'mcc-submit-on-its-way';

/**
 * A note kept on the device while a test's Submit is on its way: which attempt, and the visit
 * the student was on (see features/tests/use-leave-watch.ts). If the app is shut before the
 * answer comes, opening the test again carries on with that visit, so that pressing Submit and
 * closing the app is not taken for leaving the test. Two ids and nothing else: no answers, no
 * score. It is removed as soon as the submit is answered.
 */
export interface SubmitNote {
  attemptId: string;
  visit: string;
}

export function readSubmitNote(): SubmitNote | null {
  try {
    const note: unknown = JSON.parse(authStorage?.getItem(KEY) ?? 'null');
    if (typeof note !== 'object' || note === null) return null;
    const { attemptId, visit } = note as Partial<SubmitNote>;
    return typeof attemptId === 'string' && typeof visit === 'string' ? { attemptId, visit } : null;
  } catch {
    return null;
  }
}

/** Keeps the note, or removes it when given null. Storage that is full or switched off is no error. */
export function writeSubmitNote(note: SubmitNote | null): void {
  try {
    if (note) authStorage?.setItem(KEY, JSON.stringify(note));
    else authStorage?.removeItem(KEY);
  } catch {
    // Without the note the app behaves as it did before there was one.
  }
}
