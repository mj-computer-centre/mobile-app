// Demo progress for the dev bypass: the demo student has watched the first video of the first
// course and stopped half-way through the second, and staff see three demo students' reports.
import {
  contentProgress,
  lessonsInOrder,
  type CourseDetail,
  type CourseProgress,
  type LessonProgress,
} from '@mcc/shared';
import type { QueryKey } from '@tanstack/react-query';

import { adminKeys, type Student } from '@/features/admin';
import { progressKeys } from '@/features/progress';
import { DEV_USER_ID } from '@/lib/dev-bypass';

type Set = (key: QueryKey, data: unknown) => void;

/** The demo student's own progress in `course`: one video watched, the next half-way. */
export function demoMyProgress(course: CourseDetail, now: number): LessonProgress[] {
  const videos = lessonsInOrder(course.contents).flatMap(({ item }) =>
    item.kind === 'video' ? [item] : [],
  );
  const [first, second] = videos;
  const at = (minutesAgo: number) => new Date(now - minutesAgo * 60_000).toISOString();
  const list: LessonProgress[] = [];
  if (second) {
    const length = second.durationSeconds ?? 400;
    list.push({
      lessonId: second.id,
      courseId: course.id,
      positionSeconds: Math.round(length / 2),
      durationSeconds: length,
      done: false,
      lastOpenedAt: at(30),
    });
  }
  if (first) {
    list.push({
      lessonId: first.id,
      courseId: course.id,
      positionSeconds: first.durationSeconds ?? 300,
      durationSeconds: first.durationSeconds,
      done: true,
      lastOpenedAt: at(90),
    });
  }
  return list;
}

export function seedMyDemoProgress(set: Set, course: CourseDetail | undefined, now: number) {
  const mine = course ? demoMyProgress(course, now) : [];
  set(progressKeys.mine(DEV_USER_ID), mine);
  // The bar on that course's card: counted the same way as the course page.
  const done = course
    ? contentProgress(course.contents, new Map(mine.map((item) => [item.lessonId, item])))
    : null;
  const cards: CourseProgress[] =
    course && done
      ? [
          {
            courseId: course.id,
            videos: done.videos,
            videosWatched: done.videosWatched,
            videosProgress: done.videosProgress,
            lastOpenedAt: mine[0]?.lastOpenedAt ?? null,
          },
        ]
      : [];
  set(progressKeys.courses(DEV_USER_ID), cards);
}

/** Three demo students for the admin Students page and each one's page. */
export function demoStudentsWithProgress(createdAt: string, now: number): Student[] {
  return [1, 2, 3].map((n) => ({
    id: `00000000-0000-4000-8000-0000000009${String(n).padStart(2, '0')}`,
    full_name: `Demo Student ${n}`,
    email: `student${n}@example.com`,
    phone: null,
    city: n === 1 ? 'Makhdumpur' : 'Jehanabad',
    interested_course_title: n === 3 ? 'Basic Computer' : 'DCA',
    created_at: createdAt,
    videos_started: [5, 2, 0][n - 1] ?? 0,
    videos_watched: [4, 1, 0][n - 1] ?? 0,
    pdfs_opened: [2, 0, 0][n - 1] ?? 0,
    courses_opened: [1, 1, 0][n - 1] ?? 0,
    tests_taken: [1, 0, 0][n - 1] ?? 0,
    last_active_at: n === 3 ? null : new Date(now - n * 3_600_000).toISOString(),
  }));
}

export function seedDemoStudentPages(
  set: Set,
  students: Student[],
  course: CourseDetail | undefined,
  now: number,
) {
  const videos = course
    ? lessonsInOrder(course.contents).flatMap(({ item }) => (item.kind === 'video' ? [item] : []))
    : [];
  for (const student of students) {
    if (!student.id) continue;
    const key = adminKeys.student(student.id);
    const watched = student.videos_watched ?? 0;
    set([...key, 'summary'], student);
    set(
      [...key, 'courses'],
      course
        ? [
            {
              courseId: course.id,
              title: course.title,
              videos: videos.length,
              videosWatched: Math.min(watched, videos.length),
              videosProgress: Math.min(watched + 0.4, videos.length),
              pdfs: 3,
              pdfsOpened: student.pdfs_opened ?? 0,
              lastOpenedAt: student.last_active_at,
            },
          ]
        : [],
    );
    set(
      [...key, 'activity'],
      videos.slice(0, student.videos_started ?? 0).map((video, index) => ({
        lessonId: video.id,
        title: video.title,
        kind: 'video',
        courseTitle: course?.title ?? null,
        positionSeconds: index < watched ? (video.durationSeconds ?? 300) : 95,
        durationSeconds: video.durationSeconds,
        done: index < watched,
        lastOpenedAt: new Date(now - (index + 1) * 1_800_000).toISOString(),
      })),
    );
    set([...key, 'tests'], []);
  }
}
