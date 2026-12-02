import { describe, expect, it } from 'vitest';

import {
  medalFor,
  ordinal,
  toSeriesLeaderboard,
  toTestLeaderboard,
  type TestLeaderboardRow,
} from './leaderboard';

const row = (place: number, overrides: Partial<TestLeaderboardRow> = {}): TestLeaderboardRow => ({
  place,
  full_name: `Student ${place}`,
  score: 20 - place,
  time_taken_seconds: 600 + place,
  is_me: false,
  ranked_count: 23,
  total_marks: 20,
  is_final: false,
  ...overrides,
});

describe('toTestLeaderboard', () => {
  it('keeps the top 10 and, separately, the student’s own place below them', () => {
    const rows = [
      ...Array.from({ length: 10 }, (_, index) => row(index + 1)),
      row(17, { is_me: true }),
    ];
    const board = toTestLeaderboard(rows);
    expect(board.top).toHaveLength(10);
    expect(board.top.some((entry) => entry.isMe)).toBe(false);
    expect(board.me).toMatchObject({ place: 17, isMe: true, name: 'Student 17' });
    expect([board.rankedCount, board.totalMarks, board.isFinal]).toEqual([23, 20, false]);
  });

  it('has no separate entry when the student is in the top 10', () => {
    const board = toTestLeaderboard([row(1), row(2, { is_me: true }), row(3)]);
    expect(board.me).toBeNull();
    expect(board.top[1]?.isMe).toBe(true);
  });

  it('is empty before anyone has finished', () => {
    expect(toTestLeaderboard([])).toEqual({
      top: [],
      me: null,
      rankedCount: 0,
      totalMarks: 0,
      isFinal: false,
    });
  });
});

describe('toSeriesLeaderboard', () => {
  it('keeps how many tests each student has done', () => {
    const board = toSeriesLeaderboard([{ ...row(1), tests_done: 3, test_count: 5 }]);
    expect(board.top[0]?.testsDone).toBe(3);
  });
});

describe('medalFor', () => {
  it('gives gold, silver and bronze to the first three places only', () => {
    expect([1, 2, 3, 4].map(medalFor)).toEqual(['gold', 'silver', 'bronze', null]);
  });
});

describe('ordinal', () => {
  it('writes places the way people say them', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '4th',
      '11th',
      '12th',
      '13th',
      '21st',
      '22nd',
      '23rd',
      '101st',
      '111th',
    ]);
  });
});
