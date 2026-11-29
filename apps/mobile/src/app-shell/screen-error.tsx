import { useQueryClient } from '@tanstack/react-query';
import type { ErrorBoundaryProps } from 'expo-router';

import { catalogKeys } from '@/features/catalog';
import { ErrorState } from '@/ui';

/**
 * Shown in place of a screen that failed while drawing, so one broken page never closes the app:
 * the header's back button still works. Trying again first drops the course content kept on the
 * phone, because a copy saved by an older version of the app is the likeliest thing to break a
 * page, and the screen then loads a fresh one.
 */
export function ScreenError({ error, retry }: ErrorBoundaryProps) {
  const queryClient = useQueryClient();
  return (
    <ErrorState
      error={error}
      onRetry={() => {
        queryClient.removeQueries({ queryKey: catalogKeys.all });
        void retry();
      }}
    />
  );
}
