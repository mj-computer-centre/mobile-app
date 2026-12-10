// Demo data for the dev bypass: a class that is live and one about to start, the centre's
// documents, and stars on the videos.
import {
  lessonsInOrder,
  parentKeyOf,
  toCentreDocument,
  type Centre,
  type CentreDocument,
  type CourseDetail,
  type LiveLesson,
  type VideoRating,
} from '@mcc/shared';

import { demoId } from './demo-content';

/** The second video of the first course is on now; the fourth starts in 45 minutes. */
export function demoLives(course: CourseDetail | undefined, now: number): LiveLesson[] {
  if (!course) return [];
  const videos = lessonsInOrder(course.contents).flatMap((entry) =>
    entry.item.kind === 'video' ? [{ video: entry.item, trail: entry.trail }] : [],
  );
  const pick = (index: number, status: LiveLesson['status'], startsAt: number): LiveLesson[] => {
    const found = videos[index];
    if (!found) return [];
    return [
      {
        lessonId: found.video.id,
        title: found.video.title,
        youtubeVideoId: found.video.youtubeVideoId,
        thumbnailUrl: found.video.thumbnailUrl,
        status,
        startsAt: new Date(startsAt).toISOString(),
        courseId: course.id,
        courseTitle: course.title,
        parentKey: parentKeyOf(found.trail) ?? null,
      },
    ];
  };
  return [...pick(1, 'live', now - 12 * 60_000), ...pick(3, 'upcoming', now + 45 * 60_000)];
}

// Google's own public samples (from its Docs and Sheets guides), so the reader has something
// real to open: a made-up id would only show Drive's "not found" page.
const SAMPLE_SHEET = '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms';
const SAMPLE_DOC = '195j9eDD3ccgjQRttHhJPymLJUCOUjs-jmwTrekvdjFE';

/** Students are given only what is switched on, as row-level security does; staff every one. */
export function demoDocuments(centres: readonly Centre[], staff: boolean): CentreDocument[] {
  const [first, second] = centres;
  const rows = [
    {
      id: demoId(961),
      title: 'Fee chart 2026',
      centre_id: null,
      drive_kind: 'file',
      drive_id: SAMPLE_SHEET,
      is_active: true,
      created_at: '2026-12-01T05:00:00.000Z',
    },
    {
      id: demoId(962),
      title: 'Time table: December',
      centre_id: first?.id ?? null,
      drive_kind: 'spreadsheet',
      drive_id: SAMPLE_SHEET,
      is_active: true,
      created_at: '2026-12-05T05:00:00.000Z',
    },
    {
      id: demoId(963),
      title: 'ADCA syllabus',
      centre_id: first?.id ?? null,
      drive_kind: 'document',
      drive_id: SAMPLE_DOC,
      is_active: true,
      created_at: '2026-12-03T05:00:00.000Z',
    },
    {
      id: demoId(964),
      title: 'Batch list',
      centre_id: second?.id ?? null,
      drive_kind: 'document',
      drive_id: SAMPLE_DOC,
      is_active: true,
      created_at: '2026-12-04T05:00:00.000Z',
    },
    {
      id: demoId(965),
      title: 'Holiday list 2027 (not ready)',
      centre_id: null,
      drive_kind: 'file',
      drive_id: SAMPLE_SHEET,
      is_active: false,
      created_at: '2026-12-06T05:00:00.000Z',
    },
  ];
  return rows.filter((row) => staff || row.is_active).map(toCentreDocument);
}

/** Stars for a video, steady for the same video: some rated by this student, one not at all. */
export function demoRating(index: number): VideoRating {
  const ratings = (index * 7) % 23;
  if (ratings === 0) return { average: null, ratings: 0, mine: null };
  return {
    average: Math.round((3.4 + ((index * 3) % 16) / 10) * 100) / 100,
    ratings,
    mine: index % 3 === 0 ? 4 : null,
  };
}
