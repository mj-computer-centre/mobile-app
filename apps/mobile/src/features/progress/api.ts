import {
  toCourseProgress,
  toLessonProgress,
  type CourseProgress,
  type LessonProgress,
  type ProgressEntry,
} from '@mcc/shared';

import { run, runVoid } from '@/lib/data';
import { supabase } from '@/lib/supabase';

/**
 * The signed-in person's progress, most recent first. Filtered by user as well as by row-level
 * security, because staff may read everyone's rows.
 */
export async function fetchMyProgress(userId: string): Promise<LessonProgress[]> {
  const rows = await run(
    supabase()
      .from('lesson_progress')
      .select(
        'lesson_id, course_id, position_seconds, duration_seconds, completed_at, last_opened_at',
      )
      .eq('user_id', userId)
      .order('last_opened_at', { ascending: false }),
  );
  return rows.map(toLessonProgress);
}

/** Saves a lesson opened, or a place in a video. The database decides what counts as done. */
export async function recordProgress(entry: ProgressEntry): Promise<void> {
  await runVoid(
    supabase().rpc('record_lesson_progress', {
      p_lesson_id: entry.lessonId,
      ...(entry.courseId ? { p_course_id: entry.courseId } : {}),
      p_position_seconds: Math.round(entry.positionSeconds),
      ...(entry.durationSeconds ? { p_duration_seconds: Math.round(entry.durationSeconds) } : {}),
    }),
  );
}

/** The signed-in person's progress in each published course, for the bars on the course cards. */
export async function fetchMyCourseProgress(userId: string): Promise<CourseProgress[]> {
  const rows = await run(supabase().rpc('student_course_progress', { p_user_id: userId }));
  return rows.map(toCourseProgress);
}
