import { toDailyActivity, type DailyActivity, type LessonKind } from '@mcc/shared';

import { run } from '@/lib/data';
import { supabase } from '@/lib/supabase';

const PAGE_SIZE = 1000; // PostgREST's default maximum rows per request

/** Every student's days from `fromDay` on (India's days), fetched a page at a time. */
export async function fetchDailyActivity(fromDay: string): Promise<DailyActivity[]> {
  const all: DailyActivity[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const page = await run(
      supabase()
        .from('student_daily_activity')
        .select('*')
        .gte('day', fromDay)
        .order('day', { ascending: false })
        .order('user_id')
        .range(from, from + PAGE_SIZE - 1),
    );
    for (const row of page) {
      const day = toDailyActivity(row);
      if (day) all.push(day);
    }
    if (page.length < PAGE_SIZE) return all;
  }
}

/** One student's days from `fromDay` on, most recent first. */
export async function fetchStudentDays(userId: string, fromDay: string): Promise<DailyActivity[]> {
  const rows = await run(
    supabase()
      .from('student_daily_activity')
      .select('*')
      .eq('user_id', userId)
      .gte('day', fromDay)
      .order('day', { ascending: false }),
  );
  return rows.flatMap((row) => {
    const day = toDailyActivity(row);
    return day ? [day] : [];
  });
}

/** A video or PDF a student opened on a day, with how long the video played. */
export interface DayLesson {
  day: string;
  lessonId: string;
  title: string;
  kind: LessonKind;
  courseTitle: string | null;
  secondsWatched: number;
  lastAt: string;
}

/** What a student opened on each day from `fromDay` on, most recent first. */
export async function fetchStudentDayLessons(
  userId: string,
  fromDay: string,
): Promise<DayLesson[]> {
  const rows = await run(
    supabase()
      .from('lesson_activity_days')
      .select('day, lesson_id, seconds_watched, last_at, lessons(title, kind), courses(title)')
      .eq('user_id', userId)
      .gte('day', fromDay)
      .order('day', { ascending: false })
      .order('last_at', { ascending: false }),
  );
  return rows.map((row) => ({
    day: row.day,
    lessonId: row.lesson_id,
    title: row.lessons?.title ?? 'A lesson that was removed',
    kind: row.lessons?.kind ?? 'video',
    courseTitle: row.courses?.title ?? null,
    secondsWatched: row.seconds_watched,
    lastAt: row.last_at,
  }));
}
