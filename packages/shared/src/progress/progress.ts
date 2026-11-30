/**
 * A student's progress: where they are in each video, and what they have finished. The database
 * decides what counts as done (record_lesson_progress: 90 % of a video, or opening a PDF); these
 * helpers only read it.
 */
import type { TableRow } from '../db';
import { lessonsInOrder, notesIn, parentKeyOf } from '../catalog/tree';
import type { ContentNode, VideoLesson } from '../catalog/types';

export interface LessonProgress {
  lessonId: string;
  /** The course the lesson was last opened from. */
  courseId: string | null;
  positionSeconds: number;
  durationSeconds: number | null;
  /** Watched to 90 % (a video) or opened (a PDF). */
  done: boolean;
  lastOpenedAt: string;
}

export type LessonProgressRow = Pick<
  TableRow<'lesson_progress'>,
  | 'lesson_id'
  | 'course_id'
  | 'position_seconds'
  | 'duration_seconds'
  | 'completed_at'
  | 'last_opened_at'
>;

export function toLessonProgress(row: LessonProgressRow): LessonProgress {
  return {
    lessonId: row.lesson_id,
    courseId: row.course_id,
    positionSeconds: row.position_seconds,
    durationSeconds: row.duration_seconds,
    done: row.completed_at !== null,
    lastOpenedAt: row.last_opened_at,
  };
}

/** Under this, a video starts from the beginning: the student had barely begun. */
const BARELY_STARTED_SECONDS = 15;
/** Within this of the end, a video starts again from the beginning: it was finished. */
const NEAR_END_SECONDS = 20;
/** A resumed video starts a little before where it stopped, so the sentence is not cut. */
const REWIND_SECONDS = 3;

/** The second to start a video at: where the student left it, or 0. */
export function resumeAt(
  progress: Pick<LessonProgress, 'positionSeconds' | 'durationSeconds'> | undefined,
  durationSeconds?: number | null,
): number {
  if (!progress) return 0;
  const position = progress.positionSeconds;
  const duration = progress.durationSeconds ?? durationSeconds ?? null;
  if (position < BARELY_STARTED_SECONDS) return 0;
  if (duration !== null && position >= duration - NEAR_END_SECONDS) return 0;
  return Math.max(0, Math.floor(position - REWIND_SECONDS));
}

export interface ContentProgress {
  videos: number;
  videosWatched: number;
  pdfs: number;
  pdfsOpened: number;
}

/**
 * How much of what `nodes` hold the student has done: each video and PDF counted once, even
 * when it appears in two places, and a video watched from another course counts here too.
 */
export function contentProgress(
  nodes: readonly ContentNode[],
  progress: ReadonlyMap<string, Pick<LessonProgress, 'done'>>,
): ContentProgress {
  const videoIds = new Set<string>();
  for (const { item } of lessonsInOrder(nodes)) {
    if (item.kind === 'video') videoIds.add(item.id);
  }
  const pdfIds = new Set(notesIn(nodes).map((note) => note.pdf.id));
  const done = (id: string) => progress.get(id)?.done === true;
  return {
    videos: videoIds.size,
    videosWatched: [...videoIds].filter(done).length,
    pdfs: pdfIds.size,
    pdfsOpened: [...pdfIds].filter(done).length,
  };
}

/** "3 of 12 videos watched", or null when there are no videos. */
export function videosWatchedLabel(progress: Pick<ContentProgress, 'videos' | 'videosWatched'>) {
  if (progress.videos === 0) return null;
  const noun = progress.videos === 1 ? 'video' : 'videos';
  return `${progress.videosWatched} of ${progress.videos} ${noun} watched`;
}

/** 0 to 1: the share of videos watched, for a progress bar. */
export function watchedShare(progress: Pick<ContentProgress, 'videos' | 'videosWatched'>): number {
  return progress.videos === 0 ? 0 : progress.videosWatched / progress.videos;
}

/** What the app records: a lesson opened, and for a video where the student is in it. */
export interface ProgressEntry {
  lessonId: string;
  courseId: string | null;
  kind: 'video' | 'pdf';
  positionSeconds: number;
  durationSeconds: number | null;
}

/** The share of a video that makes it watched; record_lesson_progress uses the same. */
export const WATCHED_SHARE = 0.9;

/**
 * The student's progress list with `entry` applied, as the database will store it: most recent
 * first, done once 90 % of a video is reached or a PDF is opened, and never undone. Lets the app
 * show a tick or "Continue" straight away instead of waiting for a reload.
 */
export function applyProgress(
  list: readonly LessonProgress[],
  entry: ProgressEntry,
  now: string,
): LessonProgress[] {
  const before = list.find((item) => item.lessonId === entry.lessonId);
  const duration =
    entry.durationSeconds && entry.durationSeconds > 0
      ? entry.durationSeconds
      : (before?.durationSeconds ?? null);
  const position = Math.max(
    0,
    Math.round(duration ? Math.min(entry.positionSeconds, duration) : entry.positionSeconds),
  );
  const reached =
    entry.kind === 'pdf' || (duration !== null && position >= duration * WATCHED_SHARE);
  const updated: LessonProgress = {
    lessonId: entry.lessonId,
    courseId: entry.courseId ?? before?.courseId ?? null,
    positionSeconds: position,
    durationSeconds: duration,
    done: (before?.done ?? false) || reached,
    lastOpenedAt: now,
  };
  return [updated, ...list.filter((item) => item.lessonId !== entry.lessonId)];
}

export interface NextVideo {
  video: VideoLesson;
  /** The key of the place it sits in, for the player's "In Unit 2" list. */
  from: string | undefined;
  /** True when the student had started this video and stopped part-way. */
  resuming: boolean;
}

/**
 * What "Continue" opens in a course: the video the student was last on, if they stopped
 * part-way; otherwise the next video after it they have not watched; otherwise the first video
 * they have not watched. Null when the student has not started the course, or has watched every
 * video in it.
 */
export function nextToWatch(
  contents: readonly ContentNode[],
  progress: readonly LessonProgress[],
): NextVideo | null {
  const videos = lessonsInOrder(contents).filter(
    (entry): entry is { item: VideoLesson; trail: typeof entry.trail } =>
      entry.item.kind === 'video',
  );
  const byLesson = new Map(progress.map((item) => [item.lessonId, item]));
  const ids = new Set(videos.map((entry) => entry.item.id));
  const last = progress.find((item) => ids.has(item.lessonId));
  if (!last) return null;
  const pick = (index: number, resuming: boolean): NextVideo | null => {
    const entry = videos[index];
    return entry ? { video: entry.item, from: parentKeyOf(entry.trail), resuming } : null;
  };
  const at = videos.findIndex((entry) => entry.item.id === last.lessonId);
  if (!last.done) return pick(at, resumeAt(last, videos[at]?.item.durationSeconds) > 0);
  const notWatched = (entry: (typeof videos)[number]) => byLesson.get(entry.item.id)?.done !== true;
  const after = videos.findIndex((entry, index) => index > at && notWatched(entry));
  if (after >= 0) return pick(after, false);
  const first = videos.findIndex(notWatched);
  return first >= 0 ? pick(first, false) : null;
}
