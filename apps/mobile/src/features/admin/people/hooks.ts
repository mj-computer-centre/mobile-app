import { activityFromDay, addDays, indiaDay, type StaffRole } from '@mcc/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { adminKeys } from '../shared/keys';
import { fetchDailyActivity, fetchStudentDayLessons, fetchStudentDays } from './activity-api';
import {
  addStaff,
  exportStudentsCsv,
  fetchDashboardStats,
  fetchStaff,
  fetchStudents,
  removeStaff,
} from './api';
import { fetchStudent, fetchStudentCourses, fetchStudentTests, removeStudent } from './student-api';

export function useDashboardStats() {
  return useQuery({ queryKey: adminKeys.dashboard, queryFn: fetchDashboardStats });
}

export function useStudents() {
  return useQuery({ queryKey: adminKeys.students, queryFn: fetchStudents });
}

/** How many days the Students page and each student's page look back. */
export const ACTIVITY_DAYS = 30;

/**
 * Today, as India counts it. Read when the screen first draws (never while it redraws), so a
 * page left open past midnight keeps its days until it is opened again.
 */
export function useIndiaToday(): string {
  const [today] = useState(() => indiaDay(new Date()));
  return today;
}

/**
 * Every student's days over the last ACTIVITY_DAYS days, and further back to the day the
 * "Daily" tab counts from when that is earlier.
 */
export function useDailyActivity(today: string) {
  const fromDay = activityFromDay(today, ACTIVITY_DAYS);
  return useQuery({
    queryKey: adminKeys.activity(fromDay),
    queryFn: () => fetchDailyActivity(fromDay),
  });
}

/** One student's page. Personal data: under the admin key, so never kept on disk. */
export function useStudent(userId: string, today: string) {
  const key = adminKeys.student(userId);
  const fromDay = addDays(today, -(ACTIVITY_DAYS - 1));
  return {
    student: useQuery({ queryKey: [...key, 'summary'], queryFn: () => fetchStudent(userId) }),
    courses: useQuery({
      queryKey: [...key, 'courses'],
      queryFn: () => fetchStudentCourses(userId),
    }),
    days: useQuery({
      queryKey: [...key, 'days', fromDay],
      queryFn: () => fetchStudentDays(userId, fromDay),
    }),
    dayLessons: useQuery({
      queryKey: [...key, 'day-lessons', fromDay],
      queryFn: () => fetchStudentDayLessons(userId, fromDay),
    }),
    tests: useQuery({ queryKey: [...key, 'tests'], queryFn: () => fetchStudentTests(userId) }),
  };
}

/** Deletes a student's account; the list forgets them at once. */
export function useRemoveStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removeStudent,
    onSuccess: (_, userId) => {
      queryClient.removeQueries({ queryKey: adminKeys.student(userId) });
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: adminKeys.students }),
        queryClient.invalidateQueries({ queryKey: ['admin', 'activity'] }),
        queryClient.invalidateQueries({ queryKey: adminKeys.dashboard }),
      ]);
    },
  });
}

export function useExportStudents() {
  return useMutation({ mutationFn: exportStudentsCsv });
}

export function useStaffList() {
  return useQuery({ queryKey: adminKeys.staff, queryFn: fetchStaff });
}

export function useStaffActions() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: adminKeys.staff });
  return {
    add: useMutation({
      mutationFn: ({ email, role }: { email: string; role: StaffRole }) => addStaff(email, role),
      onSuccess: refresh,
    }),
    remove: useMutation({ mutationFn: removeStaff, onSuccess: refresh }),
  };
}
