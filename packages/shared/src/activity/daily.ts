/**
 * Day-by-day activity, for the admin Students pages and the closed-testing tracker. Days are
 * India's days ("2026-12-01"), as the database counts them (private.india_today); India has no
 * summer time, so a fixed +5:30 gives the same day on every phone and computer.
 */
import type { ViewRow } from '../db';
import { formatDayAndDate, formatMinutes, type DateInput } from '../datetime/format';

const INDIA_OFFSET_MS = 330 * 60_000;
const DAY_MS = 86_400_000;

/** India's day for an instant: "2026-12-01". */
export function indiaDay(at: DateInput): string {
  const ms = at instanceof Date ? at.getTime() : new Date(at).getTime();
  return new Date(ms + INDIA_OFFSET_MS).toISOString().slice(0, 10);
}

function dayToUtcMs(day: string): number {
  const [year = 1970, month = 1, date = 1] = day.split('-').map(Number);
  return Date.UTC(year, month - 1, date);
}

/** The day `count` days after `day` (before, when negative). */
export function addDays(day: string, count: number): string {
  return new Date(dayToUtcMs(day) + count * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to`: 0 for the same day. */
export function daysBetween(from: string, to: string): number {
  return Math.round((dayToUtcMs(to) - dayToUtcMs(from)) / DAY_MS);
}

/** The last `count` days up to and including `today`, oldest first. */
export function lastDays(today: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => addDays(today, index - count + 1));
}

/** "Tue, 1 Dec", written the same everywhere whatever the device's time zone. */
export function formatDay(day: string): string {
  const [year = 1970, month = 1, date = 1] = day.split('-').map(Number);
  return formatDayAndDate(new Date(year, month - 1, date));
}

/** One student's day. */
export interface DailyActivity {
  userId: string;
  day: string;
  appOpens: number;
  onAndroid: boolean;
  onWeb: boolean;
  secondsWatched: number;
  videos: number;
  pdfs: number;
  tests: number;
}

export function toDailyActivity(row: ViewRow<'student_daily_activity'>): DailyActivity | null {
  if (!row.user_id || !row.day) return null;
  return {
    userId: row.user_id,
    day: row.day,
    appOpens: row.app_opens ?? 0,
    onAndroid: row.on_android ?? false,
    onWeb: row.on_web ?? false,
    secondsWatched: row.seconds_watched ?? 0,
    videos: row.videos ?? 0,
    pdfs: row.pdfs ?? 0,
    tests: row.tests ?? 0,
  };
}

/**
 * How much a student did on a day, for the coloured squares: nothing, only opened the app, or
 * studied (a video, a PDF or a test).
 */
export type ActivityLevel = 'none' | 'opened' | 'studied';

export function activityLevel(day: DailyActivity | undefined): ActivityLevel {
  if (!day) return 'none';
  if (day.secondsWatched > 0 || day.videos > 0 || day.pdfs > 0 || day.tests > 0) return 'studied';
  return day.appOpens > 0 ? 'opened' : 'none';
}

/** 0 → "0 min", 40 → "under 1 min", 1380 → "23 min", 3900 → "1 hr 5 min". */
export function formatWatchTime(seconds: number): string {
  if (seconds > 0 && seconds < 60) return 'under 1 min';
  return formatMinutes(Math.floor(seconds / 60));
}

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/** "23 min watched · 3 videos · 1 PDF · 1 test", or "Opened the app" on a day with no study. */
export function describeDay(day: DailyActivity): string {
  const parts = [
    day.secondsWatched > 0 ? `${formatWatchTime(day.secondsWatched)} watched` : null,
    day.videos > 0 ? plural(day.videos, 'video') : null,
    day.pdfs > 0 ? plural(day.pdfs, 'PDF') : null,
    day.tests > 0 ? plural(day.tests, 'test') : null,
  ].filter(Boolean);
  if (parts.length > 0) return parts.join(' · ');
  return day.appOpens > 1 ? `Opened the app ${day.appOpens} times` : 'Opened the app';
}

/** Each student's days, by student id and then by day. */
export function groupByStudent(
  rows: readonly DailyActivity[],
): ReadonlyMap<string, ReadonlyMap<string, DailyActivity>> {
  const byStudent = new Map<string, Map<string, DailyActivity>>();
  for (const row of rows) {
    const days = byStudent.get(row.userId) ?? new Map<string, DailyActivity>();
    days.set(row.day, row);
    byStudent.set(row.userId, days);
  }
  return byStudent;
}

/** On how many of `days` the student did anything at all. */
export function activeDayCount(
  activity: ReadonlyMap<string, DailyActivity> | undefined,
  days: readonly string[],
): number {
  return days.filter((day) => activityLevel(activity?.get(day)) !== 'none').length;
}

/** The time a student watched over `days`, in seconds. */
export function secondsWatchedIn(
  activity: ReadonlyMap<string, DailyActivity> | undefined,
  days: readonly string[],
): number {
  return days.reduce((sum, day) => sum + (activity?.get(day)?.secondsWatched ?? 0), 0);
}

/** For each of `days`, how many students were active, and how many studied. */
export function dailyCounts(
  rows: readonly DailyActivity[],
  days: readonly string[],
): { day: string; active: number; studied: number }[] {
  return days.map((day) => {
    const onDay = rows.filter((row) => row.day === day);
    return {
      day,
      active: onDay.filter((row) => activityLevel(row) !== 'none').length,
      studied: onDay.filter((row) => activityLevel(row) === 'studied').length,
    };
  });
}

/**
 * The day from which the Students page counts who has been seen every day: the first day with
 * a full daily record, while Google Play's closed test was under way. The owner follows the
 * testers' accounts from it (the "Daily" tab).
 */
export const DAILY_SINCE = '2026-12-01';

/** The most days the Students page ever asks for, however long ago DAILY_SINCE gets. */
const MOST_ACTIVITY_DAYS = 60;

/** The days from `since` up to and including `today`, oldest first; none when `since` is later. */
export function daysSince(since: string, today: string): string[] {
  const count = daysBetween(since, today) + 1;
  return count > 0 ? lastDays(today, count) : [];
}

/** The days the "seen every day" list goes by: from DAILY_SINCE to today, 60 at the most. */
export function dailyDays(today: string): string[] {
  return daysSince(DAILY_SINCE, today).slice(-MOST_ACTIVITY_DAYS);
}

/**
 * The first day the Students page asks the database for: `lookBack` days up to today, and
 * further back to the first of `dailyDays` when that is earlier.
 */
export function activityFromDay(today: string, lookBack: number): string {
  const usual = addDays(today, -(lookBack - 1));
  const since = dailyDays(today)[0] ?? usual;
  return since < usual ? since : usual;
}

/**
 * Whether a student has been seen on every one of `days` so far. The last of them is today,
 * which is not over: a student who has not opened the app yet this morning has not missed it.
 * So today is asked for only when it is the only day there is.
 */
export function seenEveryDay(
  activity: ReadonlyMap<string, DailyActivity> | undefined,
  days: readonly string[],
): boolean {
  if (days.length === 0) return false;
  const asked = days.length > 1 ? days.slice(0, -1) : days;
  return asked.every((day) => activityLevel(activity?.get(day)) !== 'none');
}

/** Google Play's rule for a new account: 12 testers opted in, for 14 days in a row. */
export const CLOSED_TEST_TESTERS = 12;
export const CLOSED_TEST_DAYS = 14;

export interface ClosedTestProgress {
  /** Students who have signed in so far (staff not counted). */
  testers: number;
  /** The day the 12th student signed in: the 14 days count from there. */
  reachedOn: string | null;
  /** The first day production access can be asked for. */
  endsOn: string | null;
  /** Today is day N of the 14, from 1; null before there are 12. */
  dayNumber: number | null;
  done: boolean;
}

/**
 * Where the closed test stands, from when each student signed in. An estimate: Google counts
 * testers who opted in on the Play Store, which the app cannot see; signing in to the app is the
 * closest sign of it.
 */
export function closedTestProgress(
  joinedAt: readonly DateInput[],
  today: string,
): ClosedTestProgress {
  const days = joinedAt.map(indiaDay).sort();
  const reachedOn = days[CLOSED_TEST_TESTERS - 1] ?? null;
  if (!reachedOn) {
    return { testers: days.length, reachedOn: null, endsOn: null, dayNumber: null, done: false };
  }
  const endsOn = addDays(reachedOn, CLOSED_TEST_DAYS);
  const dayNumber = daysBetween(reachedOn, today) + 1;
  return {
    testers: days.length,
    reachedOn,
    endsOn,
    dayNumber,
    done: dayNumber > CLOSED_TEST_DAYS,
  };
}
