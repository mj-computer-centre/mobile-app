/**
 * Live classes: a video that is a YouTube live stream, on now or still to start. The database
 * says which (the `live-status` function asks YouTube and writes it down); nothing here decides
 * that a class is live. This file only words it and picks what Home shows.
 */
import { z } from 'zod';

import { formatDayAndDate, formatDistance, formatTime, isSameDay } from '../datetime/format';

export type LiveStatus = 'upcoming' | 'live';

export interface LiveLesson {
  lessonId: string;
  title: string;
  youtubeVideoId: string;
  thumbnailUrl: string | null;
  status: LiveStatus;
  /** When it starts, or started; null when YouTube gave no time. */
  startsAt: string | null;
  /** The course to open it in, and the unit, lesson or chapter it sits in there. */
  courseId: string;
  courseTitle: string;
  parentKey: string | null;
}

export interface LiveLessonRow {
  lesson_id: string;
  title: string;
  youtube_video_id: string;
  thumbnail_url: string | null;
  live_status: string;
  live_starts_at: string | null;
  course_id: string;
  course_title: string;
  parent_key: string | null;
}

/** Null for a status this app does not know (a newer database), so it shows nothing wrong. */
export function toLiveLesson(row: LiveLessonRow): LiveLesson | null {
  if (row.live_status !== 'live' && row.live_status !== 'upcoming') return null;
  return {
    lessonId: row.lesson_id,
    title: row.title,
    youtubeVideoId: row.youtube_video_id,
    thumbnailUrl: row.thumbnail_url,
    status: row.live_status,
    startsAt: row.live_starts_at,
    courseId: row.course_id,
    courseTitle: row.course_title,
    parentKey: row.parent_key,
  };
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * "Live now", "Starts in 12 minutes", "Today at 5:00 PM", "Mon, 14 Dec, 5:00 PM". A class whose
 * time has come but which YouTube does not yet show as on is "Starting soon": the teacher is
 * about to press the button.
 */
export function liveLine(live: Pick<LiveLesson, 'status' | 'startsAt'>, now: number): string {
  if (live.status === 'live') return 'Live now';
  if (!live.startsAt) return 'Live class soon';
  const start = new Date(live.startsAt).getTime();
  const wait = start - now;
  if (wait <= 0) return 'Starting soon';
  if (wait < HOUR) return `Starts in ${formatDistance(wait)}`;
  const time = formatTime(live.startsAt);
  return isSameDay(start, now) ? `Today at ${time}` : `${formatDayAndDate(live.startsAt)}, ${time}`;
}

/** How many classes still to start Home lists. */
export const MAX_LIVE_SOON = 3;

/**
 * What Home shows: every class that is on, and the next few still to start (this week's; one
 * whose time passed hours ago without starting is not announced any more).
 */
export function liveOnHome(
  lives: readonly LiveLesson[],
  now: number,
): { now: LiveLesson[]; soon: LiveLesson[] } {
  const soon = lives
    .filter((live) => {
      if (live.status !== 'upcoming') return false;
      if (!live.startsAt) return true;
      const wait = new Date(live.startsAt).getTime() - now;
      return wait <= 7 * DAY && wait >= -3 * HOUR;
    })
    .sort((a, b) => (a.startsAt ?? '9').localeCompare(b.startsAt ?? '9'));
  return {
    now: lives.filter((live) => live.status === 'live'),
    soon: soon.slice(0, MAX_LIVE_SOON),
  };
}

/**
 * Whether YouTube is worth asking now: a class is on (has it ended?), or one is due within half
 * an hour, or has no time at all (has it started?). A class set for next week is left alone.
 */
export function needsLiveCheck(lives: readonly LiveLesson[], now: number): boolean {
  return lives.some((live) => {
    if (live.status === 'live' || !live.startsAt) return true;
    return new Date(live.startsAt).getTime() - now <= 30 * MINUTE;
  });
}

/** How often a screen that is waiting for a class asks again. */
export const LIVE_CHECK_EVERY_MS = MINUTE;

/** What a video's row says when it is a live class: "Live now", or when it starts. */
export interface LiveMark {
  label: string;
  /** True while the class is on. */
  now: boolean;
}

export function liveMarks(lives: readonly LiveLesson[], now: number): Map<string, LiveMark> {
  return new Map(
    lives.map((live) => [
      live.lessonId,
      { label: liveLine(live, now), now: live.status === 'live' },
    ]),
  );
}

/** Contract of the `live-status` edge function (supabase/functions/live-status). */
export const liveStatusResponseSchema = z.object({
  /** False when someone else asked YouTube within the last 45 seconds. */
  checked: z.boolean(),
  /** How many classes changed (started, ended, moved). */
  changed: z.number().int().nonnegative(),
});

export type LiveStatusResponse = z.infer<typeof liveStatusResponseSchema>;
