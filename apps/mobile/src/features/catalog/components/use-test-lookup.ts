import type { MyTest } from '@mcc/shared';

import { useMyTests, useServerNow } from '@/features/tests';

export interface TestLookup {
  /** The student's own view of a test (open, finished, their score), when it is loaded. */
  find: (testId: string) => MyTest | undefined;
  /** The server's time, for where each test stands. */
  now: number;
}

/** The student's tests, to show a test placed in a course with where it stands for them. */
export function useTestLookup(): TestLookup {
  const tests = useMyTests();
  const now = useServerNow(tests.data?.clockOffsetMs ?? 0);
  const list = tests.data?.tests ?? [];
  return { find: (testId) => list.find((test) => test.id === testId), now };
}
