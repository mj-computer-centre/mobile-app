import { describe, expect, it } from 'vitest';

import {
  activeDayCount,
  activityLevel,
  addDays,
  closedTestProgress,
  dailyCounts,
  daysBetween,
  describeDay,
  formatDay,
  formatWatchTime,
  groupByStudent,
  indiaDay,
  lastDays,
  secondsWatchedIn,
  toDailyActivity,
  type DailyActivity,
} from './daily';

const day = (over: Partial<DailyActivity> = {}): DailyActivity => ({
  userId: 'u1',
  day: '2026-12-01',
  appOpens: 0,
  onAndroid: false,
  onWeb: false,
  secondsWatched: 0,
  videos: 0,
  pdfs: 0,
  tests: 0,
  ...over,
});

describe('India days', () => {
  it('counts the day in India, whatever the device’s time zone', () => {
    // 20:00 UTC on 30 Nov is 01:30 on 1 Dec in India.
    expect(indiaDay('2026-11-30T20:00:00Z')).toBe('2026-12-01');
    expect(indiaDay('2026-11-30T18:00:00Z')).toBe('2026-11-30');
  });

  it('steps across months and counts days between', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-01', -1)).toBe('2026-11-30');
    expect(daysBetween('2026-11-29', '2026-12-13')).toBe(14);
    expect(lastDays('2026-12-01', 3)).toEqual(['2026-11-29', '2026-11-30', '2026-12-01']);
  });

  it('writes a day the way the app writes dates', () => {
    expect(formatDay('2026-12-01')).toBe('Tue, 1 Dec');
  });
});

describe('a student’s day', () => {
  it('reads a row of the daily report, and skips an empty one', () => {
    expect(
      toDailyActivity({
        user_id: 'u1',
        day: '2026-12-01',
        app_opens: 2,
        on_android: true,
        on_web: null,
        seconds_watched: 600,
        videos: 2,
        pdfs: null,
        tests: 0,
      }),
    ).toEqual(day({ appOpens: 2, onAndroid: true, secondsWatched: 600, videos: 2 }));
    expect(
      toDailyActivity({
        user_id: null,
        day: null,
        app_opens: null,
        on_android: null,
        on_web: null,
        seconds_watched: null,
        videos: null,
        pdfs: null,
        tests: null,
      }),
    ).toBeNull();
  });

  it('tells studying from only opening the app', () => {
    expect(activityLevel(undefined)).toBe('none');
    expect(activityLevel(day({ appOpens: 3 }))).toBe('opened');
    expect(activityLevel(day({ pdfs: 1 }))).toBe('studied');
    expect(activityLevel(day({ tests: 1 }))).toBe('studied');
  });

  it('describes the day in a line', () => {
    expect(describeDay(day({ secondsWatched: 1380, videos: 3, pdfs: 1, tests: 1 }))).toBe(
      '23 min watched · 3 videos · 1 PDF · 1 test',
    );
    expect(describeDay(day({ appOpens: 1 }))).toBe('Opened the app');
    expect(describeDay(day({ appOpens: 4 }))).toBe('Opened the app 4 times');
    expect(formatWatchTime(40)).toBe('under 1 min');
    expect(formatWatchTime(3900)).toBe('1 hr 5 min');
  });
});

describe('across students and days', () => {
  const rows = [
    day({ userId: 'a', day: '2026-11-30', appOpens: 1 }),
    day({ userId: 'a', day: '2026-12-01', secondsWatched: 300, videos: 1 }),
    day({ userId: 'b', day: '2026-12-01', appOpens: 2 }),
  ];
  const days = ['2026-11-30', '2026-12-01'];

  it('counts each student’s active days and watched time', () => {
    const byStudent = groupByStudent(rows);
    expect(activeDayCount(byStudent.get('a'), days)).toBe(2);
    expect(activeDayCount(byStudent.get('c'), days)).toBe(0);
    expect(secondsWatchedIn(byStudent.get('a'), days)).toBe(300);
  });

  it('counts the students active, and studying, on each day', () => {
    expect(dailyCounts(rows, days)).toEqual([
      { day: '2026-11-30', active: 1, studied: 0 },
      { day: '2026-12-01', active: 2, studied: 1 },
    ]);
  });
});

describe('closed test', () => {
  const joined = (count: number, from = '2026-11-29T06:00:00Z') =>
    Array.from({ length: count }, (_, i) =>
      new Date(new Date(from).getTime() + i * 3_600_000).toISOString(),
    );

  it('waits for 12 testers', () => {
    expect(closedTestProgress(joined(11), '2026-12-01')).toEqual({
      testers: 11,
      reachedOn: null,
      endsOn: null,
      dayNumber: null,
      done: false,
    });
  });

  it('counts 14 days from the day the 12th tester joined', () => {
    // The 12th joins at 17:00 UTC on 29 Nov: 22:30 in India, still the 29th.
    expect(closedTestProgress(joined(20), '2026-12-01')).toEqual({
      testers: 20,
      reachedOn: '2026-11-29',
      endsOn: '2026-12-13',
      dayNumber: 3,
      done: false,
    });
    expect(closedTestProgress(joined(20), '2026-12-13').done).toBe(true);
  });
});
