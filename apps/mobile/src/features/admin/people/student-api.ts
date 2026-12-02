import { removeStudentResponseSchema } from '@mcc/shared';

import { invokeFunction, run, runMaybe } from '@/lib/data';
import { supabase } from '@/lib/supabase';

import type { Student } from './api';

/** One student's line of the report: who they are and what they have done in total. */
export async function fetchStudent(userId: string): Promise<Student | null> {
  return runMaybe(supabase().from('student_progress').select('*').eq('id', userId).maybeSingle());
}

export interface CourseProgressRow {
  courseId: string;
  title: string;
  videos: number;
  videosWatched: number;
  /** Videos' worth watched, part-watched ones counted by how far they got. */
  videosProgress: number;
  pdfs: number;
  pdfsOpened: number;
  lastOpenedAt: string | null;
}

/** Each published course with how much of it the student has done, most recently used first. */
export async function fetchStudentCourses(userId: string): Promise<CourseProgressRow[]> {
  const rows = await run(supabase().rpc('student_course_progress', { p_user_id: userId }));
  return rows.map((row) => ({
    courseId: row.course_id,
    title: row.title,
    videos: row.videos,
    videosWatched: row.videos_watched,
    videosProgress: row.videos_progress ?? row.videos_watched,
    pdfs: row.pdfs,
    pdfsOpened: row.pdfs_opened,
    lastOpenedAt: row.last_opened_at,
  }));
}

export interface StudentTestRow {
  attemptId: string;
  testId: string;
  title: string;
  startedAt: string;
  isFinished: boolean;
  isLate: boolean;
  score: number;
  totalMarks: number;
}

/** The tests the student has taken, newest first, with their scores (marked by the database). */
export async function fetchStudentTests(userId: string): Promise<StudentTestRow[]> {
  const attempts = await run(
    supabase()
      .from('test_attempts')
      .select('id, test_id, started_at, attempt_number, tests(title)')
      .eq('user_id', userId)
      .order('started_at', { ascending: false }),
  );
  return Promise.all(
    attempts.map(async (attempt) => {
      const summary = await run(
        supabase().rpc('test_attempt_summary', { p_attempt_id: attempt.id }),
      );
      const row = summary[0];
      return {
        attemptId: attempt.id,
        testId: attempt.test_id,
        title: `${attempt.tests?.title ?? 'A test'}${attempt.attempt_number > 1 ? ` (attempt ${attempt.attempt_number})` : ''}`,
        startedAt: attempt.started_at,
        isFinished: row?.is_finished ?? false,
        isLate: row?.is_late ?? false,
        score: row?.score ?? 0,
        totalMarks: row?.total_marks ?? 0,
      };
    }),
  );
}

/**
 * Deletes a student's account and everything kept for it, through the remove-student edge
 * function (staff only; someone on the staff is refused).
 */
export async function removeStudent(userId: string): Promise<void> {
  await invokeFunction('remove-student', { userId }, removeStudentResponseSchema);
}
