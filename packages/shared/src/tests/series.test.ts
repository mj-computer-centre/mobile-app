import { describe, expect, it } from 'vitest';

import { testSeriesFormSchema, testSeriesFormToRow } from '../schemas/test-series';
import { toMyTest, type MyTestRow } from './mappers';
import { seriesProgress, seriesTests, toPublicTestSeries, toTestSeries } from './series';
import type { MyTest } from './types';

const HOUR = 3_600_000;
const NOW = Date.parse('2026-12-01T05:00:00.000Z');
const iso = (offsetMs: number) => new Date(NOW + offsetMs).toISOString();

function myTest(id: string, overrides: Partial<MyTestRow> = {}): MyTest {
  return toMyTest({
    id,
    title: `Test ${id}`,
    description: '',
    course_id: null,
    course_title: null,
    duration_minutes: 30,
    starts_at: iso(-HOUR),
    ends_at: iso(HOUR),
    allow_late: false,
    show_review: true,
    pass_percent: null,
    question_count: 10,
    total_marks: 10,
    attempt_id: null,
    attempt_started_at: null,
    attempt_deadline_at: null,
    attempt_submitted_at: null,
    attempt_is_late: null,
    score: null,
    server_now: iso(0),
    allow_retake: false,
    attempt_number: null,
    attempt_count: 0,
    best_score: null,
    leaves_allowed: null,
    attempt_leaves_allowed: null,
    ...overrides,
  });
}

const submitted = (id: string, score: number, totalMarks = 10) =>
  myTest(id, {
    total_marks: totalMarks,
    attempt_id: `a-${id}`,
    attempt_started_at: iso(-30 * 60_000),
    attempt_deadline_at: iso(0),
    attempt_submitted_at: iso(-60_000),
    attempt_is_late: false,
    score,
  });

describe('toTestSeries', () => {
  it('puts the tests in the series order, whatever order the rows came in', () => {
    const series = toTestSeries({
      id: 's1',
      title: 'ADCA practice series',
      description: 'Before the exam',
      is_published: true,
      test_series_items: [
        { test_id: 't3', position: 2 },
        { test_id: 't1', position: 0 },
        { test_id: 't2', position: 1 },
      ],
    });
    expect(series).toEqual({
      id: 's1',
      title: 'ADCA practice series',
      description: 'Before the exam',
      isPublished: true,
      testIds: ['t1', 't2', 't3'],
    });
  });

  it('treats a series without items as empty', () => {
    const series = toTestSeries({
      id: 's1',
      title: 'New',
      description: '',
      is_published: false,
      test_series_items: null,
    });
    expect(series.testIds).toEqual([]);
  });
});

describe('seriesTests', () => {
  it('returns the student’s tests in the series order and drops those they cannot see', () => {
    const mine = [myTest('t1'), myTest('t2'), myTest('t3')];
    const tests = seriesTests({ testIds: ['t3', 'draft', 't1'] }, mine);
    expect(tests.map((test) => test.id)).toEqual(['t3', 't1']);
  });
});

describe('seriesProgress', () => {
  it('counts finished tests and adds up their marks', () => {
    const tests = [submitted('t1', 7), submitted('t2', 15, 20), myTest('t3')];
    expect(seriesProgress(tests, NOW)).toEqual({
      total: 3,
      done: 2,
      openNow: 1,
      score: 22,
      outOf: 30,
    });
  });

  it('counts tests that can be taken late as open, and missed or upcoming ones as neither', () => {
    const tests = [
      myTest('late', { starts_at: iso(-3 * HOUR), ends_at: iso(-2 * HOUR), allow_late: true }),
      myTest('missed', { starts_at: iso(-3 * HOUR), ends_at: iso(-2 * HOUR) }),
      myTest('soon', { starts_at: iso(HOUR), ends_at: iso(2 * HOUR) }),
    ];
    expect(seriesProgress(tests, NOW)).toMatchObject({ total: 3, done: 0, openNow: 1 });
  });

  it('counts the best attempt, and a test whose retake is running as done', () => {
    const retaking = myTest('t1', {
      allow_retake: true,
      attempt_id: 'a2',
      attempt_started_at: iso(-60_000),
      attempt_deadline_at: iso(20 * 60_000),
      attempt_is_late: false,
      attempt_number: 2,
      attempt_count: 2,
      best_score: 9,
    });
    const retook = submitted('t2', 4);
    const bestOfTwo = { ...retook, attemptCount: 2, bestScore: 8 };
    expect(seriesProgress([retaking, bestOfTwo], NOW)).toEqual({
      total: 2,
      done: 2,
      openNow: 1,
      score: 17,
      outOf: 20,
    });
  });

  it('is empty for an empty series', () => {
    expect(seriesProgress([], NOW)).toEqual({ total: 0, done: 0, openNow: 0, score: 0, outOf: 0 });
  });
});

describe('toPublicTestSeries', () => {
  it('maps the public row', () => {
    expect(
      toPublicTestSeries({ id: 's1', title: 'ADCA', description: 'Ten tests', test_count: 10 }),
    ).toEqual({ id: 's1', title: 'ADCA', description: 'Ten tests', testCount: 10 });
  });
});

describe('testSeriesFormSchema', () => {
  it('needs a name and trims what is saved', () => {
    expect(testSeriesFormSchema.safeParse({ title: '  ', description: '' }).success).toBe(false);
    const values = testSeriesFormSchema.parse({ title: ' ADCA series ', description: ' Ten ' });
    expect(testSeriesFormToRow(values)).toEqual({ title: 'ADCA series', description: 'Ten' });
  });
});
