// Demo progress for the dev bypass: the demo student has watched the first video of the first
// course and stopped half-way through the second, and staff see three demo students' reports.
import {
  addDays,
  contentProgress,
  daysBetween,
  indiaDay,
  lastDays,
  lessonsInOrder,
  type CourseDetail,
  type CourseProgress,
  type DailyActivity,
  type LessonProgress,
} from '@mcc/shared';
import type { QueryKey } from '@tanstack/react-query';

import { adminKeys, type DayLesson, type Student } from '@/features/admin';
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

const DEMO_NAMES = [
  'Anjali Kumari',
  'Rahul Kumar',
  'Nisha Singh',
  'Aman Verma',
  'Sonali Raj',
  'Ritik Raj',
  'Usha Kumari',
  'Abhishek Kumar',
  'Tanu Kumari',
  'Shubham Kumar',
  'Riya Raut',
  'Prince Verma',
  'Deepak Joshi',
  'Ananya Kumari',
] as const;
const DEMO_TOWNS = ['Makhdumpur', 'Paibigha', 'Kespa', 'Jehanabad', 'Tekari'] as const;

/** Days ago each demo student signed up: 12 of them a week ago, so the closed test is running. */
const joinedDaysAgo = (n: number) => (n <= 12 ? 5 + (n % 3) : 1);

/**
 * A demo student's day `daysAgo` days back, or null when they were not seen. Fixed patterns,
 * not random, so screenshots repeat: some study most days, some only drop in, two have gone quiet.
 */
function demoDay(n: number, daysAgo: number, today: string): DailyActivity | null {
  if (daysAgo > joinedDaysAgo(n)) return null;
  if ((n === 4 || n === 9) && daysAgo < 4) return null; // gone quiet
  const seen = (n * 31 + daysAgo * 17) % 10 < (n % 3 === 0 ? 4 : 8);
  if (!seen) return null;
  const studied = (n * 13 + daysAgo * 7) % 10 < 7;
  return {
    userId: demoStudentId(n),
    day: addDays(today, -daysAgo),
    appOpens: 1 + ((n + daysAgo) % 3),
    onAndroid: true,
    onWeb: (n + daysAgo) % 5 === 0,
    secondsWatched: studied ? (((n * 97 + daysAgo * 53) % 40) + 3) * 60 : 0,
    videos: studied ? 1 + ((n + daysAgo) % 3) : 0,
    pdfs: studied && (n + daysAgo) % 4 === 0 ? 1 : 0,
    tests: daysAgo === 2 && n % 2 === 0 ? 1 : 0,
  };
}

const demoStudentId = (n: number) =>
  `00000000-0000-4000-8000-0000000009${String(n).padStart(2, '0')}`;

/** Fourteen demo students for the admin Students page, and each one's 30 days. */
export function demoStudentsWithProgress(now: number): {
  students: Student[];
  days: DailyActivity[];
} {
  const today = indiaDay(now);
  const days: DailyActivity[] = [];
  const students = DEMO_NAMES.map((name, index): Student => {
    const n = index + 1;
    const mine = lastDays(today, 30).flatMap((day) => {
      const found = demoDay(n, daysBetween(day, today), today);
      return found ? [found] : [];
    });
    days.push(...mine);
    const last = mine.at(-1);
    const videos = mine.reduce((sum, day) => sum + day.videos, 0);
    return {
      id: demoStudentId(n),
      full_name: name,
      email: `${name.toLowerCase().replace(' ', '.')}@example.com`,
      phone: null,
      city: DEMO_TOWNS[n % DEMO_TOWNS.length] ?? null,
      interested_course_title: n % 3 === 0 ? 'Basic Computer' : 'DCA',
      created_at: new Date(now - joinedDaysAgo(n) * 86_400_000 - n * 3_600_000).toISOString(),
      videos_started: videos,
      videos_watched: Math.floor(videos / 2),
      pdfs_opened: mine.reduce((sum, day) => sum + day.pdfs, 0),
      courses_opened: videos > 0 ? 1 : 0,
      tests_taken: mine.reduce((sum, day) => sum + day.tests, 0),
      last_active_at: last ? `${last.day}T10:30:00+05:30` : null,
    };
  });
  return { students, days };
}

export function seedDemoStudentPages(
  set: Set,
  { students, days }: { students: Student[]; days: DailyActivity[] },
  course: CourseDetail | undefined,
  now: number,
) {
  const fromDay = addDays(indiaDay(now), -29);
  set(adminKeys.activity(fromDay), days);
  const videos = course
    ? lessonsInOrder(course.contents).flatMap(({ item }) => (item.kind === 'video' ? [item] : []))
    : [];
  for (const student of students) {
    if (!student.id) continue;
    const key = adminKeys.student(student.id);
    const watched = student.videos_watched ?? 0;
    const mine = days.filter((day) => day.userId === student.id);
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
    set([...key, 'days', fromDay], [...mine].reverse());
    // What they opened each day: that many of the course's videos, sharing the day's minutes.
    const lessons: DayLesson[] = [...mine].reverse().flatMap((day) =>
      videos.slice(0, day.videos).map((video, index) => ({
        day: day.day,
        lessonId: video.id,
        title: video.title,
        kind: 'video' as const,
        courseTitle: course?.title ?? null,
        secondsWatched: Math.floor(day.secondsWatched / Math.max(day.videos, 1)),
        lastAt: `${day.day}T${String(18 - index).padStart(2, '0')}:00:00+05:30`,
      })),
    );
    set([...key, 'day-lessons', fromDay], lessons);
    set([...key, 'tests'], []);
  }
}
