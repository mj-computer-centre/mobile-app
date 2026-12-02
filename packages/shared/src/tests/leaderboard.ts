/**
 * Leaderboards of a test or a test series, as students see them: the top 10, and the student's
 * own place when it is lower. Worked out by the database (test_leaderboard, series_leaderboard);
 * names and numbers only.
 */

export interface LeaderboardEntry {
  /** 1 for first. Students with the same score and time share a place. */
  place: number;
  name: string;
  score: number;
  timeTakenSeconds: number;
  isMe: boolean;
  /** Series only: how many of its tests the student has finished. */
  testsDone: number | null;
}

export interface Leaderboard {
  top: LeaderboardEntry[];
  /** The student's own entry when it is below the top 10; null otherwise. */
  me: LeaderboardEntry | null;
  /** How many students are on the leaderboard. */
  rankedCount: number;
  /** What a score is out of: the test's marks, or the series' marks. */
  totalMarks: number;
  /** True once the test (or every test of the series) has closed: the order cannot change. */
  isFinal: boolean;
}

/** A row of the `test_leaderboard` function. */
export interface TestLeaderboardRow {
  place: number;
  full_name: string;
  score: number;
  time_taken_seconds: number;
  is_me: boolean;
  ranked_count: number;
  total_marks: number;
  is_final: boolean;
}

/** A row of the `series_leaderboard` function. */
export interface SeriesLeaderboardRow extends TestLeaderboardRow {
  tests_done: number;
  test_count: number;
}

export const LEADERBOARD_SIZE = 10;

function toLeaderboard(
  rows: readonly TestLeaderboardRow[],
  entry: (row: TestLeaderboardRow) => LeaderboardEntry,
): Leaderboard {
  // The database sends the top 10 first, then the caller's own row when it is lower.
  const entries = rows.map(entry);
  const first = rows[0];
  return {
    top: entries.slice(0, LEADERBOARD_SIZE),
    me: entries[LEADERBOARD_SIZE] ?? null,
    rankedCount: first?.ranked_count ?? 0,
    totalMarks: first?.total_marks ?? 0,
    isFinal: first?.is_final ?? false,
  };
}

export function toTestLeaderboard(rows: readonly TestLeaderboardRow[]): Leaderboard {
  return toLeaderboard(rows, (row) => ({
    place: row.place,
    name: row.full_name,
    score: row.score,
    timeTakenSeconds: row.time_taken_seconds,
    isMe: row.is_me,
    testsDone: null,
  }));
}

export function toSeriesLeaderboard(rows: readonly SeriesLeaderboardRow[]): Leaderboard {
  return toLeaderboard(rows, (row) => ({
    place: row.place,
    name: row.full_name,
    score: row.score,
    timeTakenSeconds: row.time_taken_seconds,
    isMe: row.is_me,
    testsDone: (row as SeriesLeaderboardRow).tests_done,
  }));
}

export type Medal = 'gold' | 'silver' | 'bronze';

/** Gold, silver and bronze for places 1 to 3 (a shared place shares the medal). */
export function medalFor(place: number): Medal | null {
  return place === 1 ? 'gold' : place === 2 ? 'silver' : place === 3 ? 'bronze' : null;
}

/** 1st, 2nd, 3rd, 4th … 11th, 12th, 13th … 21st, 22nd. */
export function ordinal(n: number): string {
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}
