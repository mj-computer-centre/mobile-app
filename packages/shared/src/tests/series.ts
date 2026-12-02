import type { TableRow } from '../db';
import { testPhase } from './status';
import type { MyTest } from './types';

/**
 * A test series: a named set of tests in the centre's order. It only groups them: each test keeps
 * its own window, attempt and score, and one test can be in several series.
 */
export interface TestSeries {
  id: string;
  title: string;
  description: string;
  isPublished: boolean;
  /** In order. A student gets only the published ones (row-level security leaves out the rest). */
  testIds: string[];
}

/** `test_series` with its embedded `test_series_items`, as the app selects them. */
export interface TestSeriesRow extends Pick<
  TableRow<'test_series'>,
  'id' | 'title' | 'description' | 'is_published'
> {
  test_series_items: Pick<TableRow<'test_series_items'>, 'test_id' | 'position'>[] | null;
}

export function toTestSeries(row: TestSeriesRow): TestSeries {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    isPublished: row.is_published,
    testIds: [...(row.test_series_items ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((item) => item.test_id),
  };
}

/** The student's own tests in a series, in the series' order. Tests they cannot see drop out. */
export function seriesTests(
  series: Pick<TestSeries, 'testIds'>,
  myTests: readonly MyTest[],
): MyTest[] {
  const byId = new Map(myTests.map((test) => [test.id, test]));
  return series.testIds.flatMap((id) => {
    const test = byId.get(id);
    return test ? [test] : [];
  });
}

/** Where one student stands in a series. */
export interface SeriesProgress {
  total: number;
  /** Submitted, or their time ran out. */
  done: number;
  /** Can be started or continued now, late attempts included. */
  openNow: number;
  /** Best marks scored in the finished tests, and what those tests were out of. */
  score: number;
  outOf: number;
}

export function seriesProgress(tests: readonly MyTest[], now: number): SeriesProgress {
  const progress: SeriesProgress = { total: tests.length, done: 0, openNow: 0, score: 0, outOf: 0 };
  for (const test of tests) {
    const phase = testPhase(test, now);
    // The best finished attempt counts. While a retake runs the test stays done, with the best
    // score so far, and is open now as well.
    if (phase === 'finished' || test.bestScore !== null) {
      progress.done += 1;
      const counted = test.bestScore ?? test.score;
      if (counted !== null) {
        progress.score += counted;
        progress.outOf += test.totalMarks;
      }
    }
    if (phase === 'open' || phase === 'in_progress' || phase === 'late_open') {
      progress.openNow += 1;
    }
  }
  return progress;
}

/** A series on the public website: its name, description and how many tests it holds. */
export interface PublicTestSeries {
  id: string;
  title: string;
  description: string;
  testCount: number;
}

export interface PublicTestSeriesRow {
  id: string;
  title: string;
  description: string;
  test_count: number;
}

export function toPublicTestSeries(row: PublicTestSeriesRow): PublicTestSeries {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    testCount: row.test_count,
  };
}
