import { moveItem, type TestSeries, type TestSeriesFormValues } from '@mcc/shared';
import { useMutation, useQuery } from '@tanstack/react-query';

import { useUserId } from '@/features/auth';

import { adminKeys } from '../shared/keys';
import { useRefreshTests } from '../tests/hooks';
import {
  addTestsToSeries,
  createTestSeries,
  deleteTestSeries,
  fetchAdminTestSeries,
  removeTestFromSeries,
  reorderSeriesTests,
  reorderTestSeries,
  setTestSeriesPublished,
  updateTestSeries,
} from './api';

export function useAdminTestSeries() {
  return useQuery({ queryKey: adminKeys.testSeries, queryFn: fetchAdminTestSeries });
}

/** One series from the admin list. Undefined while loading, null when it is gone. */
export function useAdminOneTestSeries(seriesId: string) {
  const query = useAdminTestSeries();
  const series: TestSeries | null | undefined = query.data
    ? (query.data.find((item) => item.id === seriesId) ?? null)
    : undefined;
  return { ...query, series };
}

// Every change refreshes what staff see, the students' Tests tab and the public website.

export function useCreateTestSeries() {
  const userId = useUserId();
  const refresh = useRefreshTests();
  return useMutation({
    mutationFn: (values: TestSeriesFormValues) => createTestSeries(values, userId),
    onSuccess: refresh,
  });
}

export function useUpdateTestSeries(seriesId: string) {
  const refresh = useRefreshTests();
  return useMutation({
    mutationFn: (values: TestSeriesFormValues) => updateTestSeries(seriesId, values),
    onSuccess: refresh,
  });
}

export function useSetTestSeriesPublished(seriesId: string) {
  const refresh = useRefreshTests();
  return useMutation({
    mutationFn: (isPublished: boolean) => setTestSeriesPublished(seriesId, isPublished),
    onSuccess: refresh,
  });
}

export function useDeleteTestSeries() {
  const refresh = useRefreshTests();
  return useMutation({ mutationFn: deleteTestSeries, onSuccess: refresh });
}

/** Moves a series up or down the list students see. */
export function useMoveTestSeries() {
  const refresh = useRefreshTests();
  return useMutation({
    mutationFn: ({ list, from, to }: { list: TestSeries[]; from: number; to: number }) =>
      reorderTestSeries(moveItem(list, from, to).map((item) => item.id)),
    onSuccess: refresh,
  });
}

/**
 * Putting tests into a series, taking them out and reordering them. Used from the series' page
 * and from a test's page, so the series is passed with each change.
 */
export function useSeriesTestActions() {
  const refresh = useRefreshTests();
  return {
    add: useMutation({
      mutationFn: ({ seriesId, testIds }: { seriesId: string; testIds: string[] }) =>
        addTestsToSeries(seriesId, testIds),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: ({ seriesId, testId }: { seriesId: string; testId: string }) =>
        removeTestFromSeries(seriesId, testId),
      onSuccess: refresh,
    }),
    reorder: useMutation({
      mutationFn: ({ seriesId, testIds }: { seriesId: string; testIds: string[] }) =>
        reorderSeriesTests(seriesId, testIds),
      onSuccess: refresh,
    }),
  };
}
