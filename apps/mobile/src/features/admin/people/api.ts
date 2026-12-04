import {
  activeDayCount,
  formatDay,
  secondsWatchedIn,
  seenEveryDay,
  toCsv,
  type DailyActivity,
  type StaffRole,
  type ViewRow,
} from '@mcc/shared';

import { run, runVoid } from '@/lib/data';
import { saveTextFile } from '@/lib/platform/save-text-file';
import { supabase } from '@/lib/supabase';

/** A student with what they have done: videos, PDFs, tests, and when they were last active. */
export type Student = ViewRow<'student_progress'>;
export type StaffMember = ViewRow<'staff_directory'>;

const PAGE_SIZE = 1000; // PostgREST's default maximum rows per request

/** Every student with their progress, newest first, fetched a page at a time. */
export async function fetchStudents(): Promise<Student[]> {
  const all: Student[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const page = await run(
      supabase()
        .from('student_progress')
        .select('*')
        .order('created_at', { ascending: false })
        .range(from, from + PAGE_SIZE - 1),
    );
    all.push(...page);
    if (page.length < PAGE_SIZE) return all;
  }
}

function formatDate(iso: string | null): string {
  return iso
    ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';
}

export interface StudentsExport {
  students: Student[];
  /** Each student's days, by student id. */
  activity: ReadonlyMap<string, ReadonlyMap<string, DailyActivity>>;
  /** The last 14 days, for the day columns. */
  days: readonly string[];
  /** The days the "Daily" tab goes by, from the day it counts from up to today. */
  since: readonly string[];
}

/** Downloads (web) or shares (phone) the students list as a CSV that opens in Excel. */
export async function exportStudentsCsv({
  students,
  activity,
  days,
  since,
}: StudentsExport): Promise<void> {
  const from = since[0] ? formatDay(since[0]) : 'the start';
  const daysOf = (s: Student) => (s.id ? activity.get(s.id) : undefined);
  const csv = toCsv(students, [
    { header: 'Name', value: (s) => s.full_name },
    { header: 'Mobile', value: (s) => s.phone },
    { header: 'Email', value: (s) => s.email },
    { header: 'Village or town', value: (s) => s.city },
    { header: 'Interested in', value: (s) => s.interested_course_title },
    { header: 'Joined', value: (s) => formatDate(s.created_at) },
    { header: 'Last active', value: (s) => formatDate(s.last_active_at) },
    { header: 'Videos watched', value: (s) => String(s.videos_watched ?? 0) },
    { header: 'Videos started', value: (s) => String(s.videos_started ?? 0) },
    { header: 'PDFs opened', value: (s) => String(s.pdfs_opened ?? 0) },
    { header: 'Tests taken', value: (s) => String(s.tests_taken ?? 0) },
    {
      header: `Days active (last ${days.length})`,
      value: (s) => String(activeDayCount(daysOf(s), days)),
    },
    {
      header: `Minutes watched (last ${days.length} days)`,
      value: (s) => String(Math.floor(secondsWatchedIn(daysOf(s), days) / 60)),
    },
    // For following Google Play's testers: who has not missed a day.
    {
      header: `Days seen since ${from} (of ${since.length})`,
      value: (s) => String(activeDayCount(daysOf(s), since)),
    },
    {
      header: `Seen every day since ${from}`,
      value: (s) => (seenEveryDay(daysOf(s), since) ? 'Yes' : 'No'),
    },
  ]);
  const stamp = new Date().toISOString().slice(0, 10);
  await saveTextFile(`students-${stamp}.csv`, csv, 'text/csv');
}

export async function fetchStaff(): Promise<StaffMember[]> {
  return run(supabase().from('staff_directory').select('*').order('created_at'));
}

export async function addStaff(email: string, role: StaffRole): Promise<void> {
  await run(supabase().rpc('add_staff_by_email', { p_email: email.trim(), p_role: role }));
}

export async function removeStaff(userId: string): Promise<void> {
  await runVoid(supabase().rpc('remove_staff', { p_user_id: userId }));
}

export interface DashboardStats {
  studentsTotal: number;
  studentsLast7Days: number;
  coursesPublished: number;
  coursesTotal: number;
  lessonsTotal: number;
  testsPublished: number;
  testsTotal: number;
  attemptsTotal: number;
}

export async function fetchDashboardStats(): Promise<DashboardStats> {
  const rows = await run(supabase().rpc('admin_dashboard_stats'));
  const row = rows[0];
  return {
    studentsTotal: row?.students_total ?? 0,
    studentsLast7Days: row?.students_last_7_days ?? 0,
    coursesPublished: row?.courses_published ?? 0,
    coursesTotal: row?.courses_total ?? 0,
    lessonsTotal: row?.lessons_total ?? 0,
    testsPublished: row?.tests_published ?? 0,
    testsTotal: row?.tests_total ?? 0,
    attemptsTotal: row?.attempts_total ?? 0,
  };
}
