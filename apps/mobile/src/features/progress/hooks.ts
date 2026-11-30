import {
  applyProgress,
  type CourseProgress,
  type LessonProgress,
  type ProgressEntry,
} from '@mcc/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth';
import { devBypass } from '@/lib/dev-bypass';

import { fetchMyCourseProgress, fetchMyProgress, recordProgress } from './api';

/**
 * Personal data: never under the `catalog` key, so it is never written to the phone's disk
 * (lib/query-persister.ts).
 */
export const progressKeys = {
  all: ['progress'] as const,
  mine: (userId: string) => ['progress', 'mine', userId] as const,
  courses: (userId: string) => ['progress', 'courses', userId] as const,
};

/** The signed-in student's progress, most recent first. Only behind the sign-in gate. */
export function useMyProgress() {
  const userId = useUserId();
  return useQuery({
    queryKey: progressKeys.mine(userId),
    queryFn: () => fetchMyProgress(userId),
    staleTime: 60_000,
  });
}

/** The same, by lesson id, for ticks and "where you left it". Empty while loading. */
export function useProgressByLesson(): ReadonlyMap<string, LessonProgress> {
  const progress = useMyProgress();
  return new Map((progress.data ?? []).map((item) => [item.lessonId, item]));
}

/**
 * The signed-in student's progress in each course, by course id, for the bars on the course
 * cards. A screen that is not in front (`inFront` false) stops listening, and asks again when it
 * comes back if a video was watched meanwhile.
 */
export function useMyCourseProgress(inFront = true): ReadonlyMap<string, CourseProgress> {
  const userId = useUserId();
  const query = useQuery({
    queryKey: progressKeys.courses(userId),
    queryFn: () => fetchMyCourseProgress(userId),
    staleTime: 5 * 60_000,
    subscribed: inFront,
  });
  return new Map((query.data ?? []).map((item) => [item.courseId, item]));
}

/**
 * Records progress: the list on the phone changes at once (a tick, "Continue"), and the
 * database is told in the background. A save that fails is not shown: the next one, a few
 * seconds later, carries the same information.
 */
export function useRecordProgress(): (entry: ProgressEntry) => void {
  const queryClient = useQueryClient();
  const userId = useUserId();
  return (entry) => {
    queryClient.setQueryData<LessonProgress[]>(progressKeys.mine(userId), (list) =>
      applyProgress(list ?? [], entry, new Date().toISOString()),
    );
    if (devBypass) return; // demo mode saves nothing
    recordProgress(entry)
      // The course cards ask again the next time they are in front, not on every save.
      .then(() =>
        queryClient.invalidateQueries({
          queryKey: progressKeys.courses(userId),
          refetchType: 'none',
        }),
      )
      .catch(() => undefined);
  };
}
