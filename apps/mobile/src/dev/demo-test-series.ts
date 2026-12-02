import type { PublicTestSeries, TestSeries } from '@mcc/shared';

import { demoId } from './demo-content';

/**
 * Two series over the demo tests (demo-tests.ts): one shown to students, holding a test that is
 * open, one in progress, one finished and two more; and a draft only staff see.
 */
export const demoTestSeries: TestSeries[] = [
  {
    id: demoId(451),
    title: 'ADCA practice series',
    description: 'Five tests, one a week, before the ADCA exam.',
    isPublished: true,
    testIds: [demoId(405), demoId(401), demoId(402), demoId(403), demoId(406)],
  },
  {
    id: demoId(452),
    title: 'Office skills series',
    description: '',
    isPublished: false,
    testIds: [demoId(401), demoId(404), demoId(407)],
  },
];

/** What a visitor sees: published series and how many published tests they hold. */
export const demoPublicTestSeries: PublicTestSeries[] = [
  {
    id: demoId(451),
    title: 'ADCA practice series',
    description: 'Five tests, one a week, before the ADCA exam.',
    testCount: 5,
  },
];
