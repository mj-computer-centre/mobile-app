import { withMyStars, type VideoRating } from '@mcc/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { fetchVideoRating, rateVideo } from './api';

/**
 * A person's own stars are personal: never under the `catalog` key, so never written to the
 * phone's disk (lib/query-persister.ts).
 */
export const ratingKeys = {
  all: ['ratings'] as const,
  video: (lessonId: string) => ['ratings', 'video', lessonId] as const,
  /** Staff: the totals of every video (features/admin reads them). */
  totals: ['ratings', 'totals'] as const,
};

export function useVideoRating(lessonId: string) {
  return useQuery({
    queryKey: ratingKeys.video(lessonId),
    queryFn: () => fetchVideoRating(lessonId),
    staleTime: 5 * 60_000,
  });
}

/**
 * Gives stars. The stars light up at once and the average moves with them; the database's
 * answer then replaces the guess, and a save that fails puts back what was there.
 */
export function useRateVideo(lessonId: string) {
  const queryClient = useQueryClient();
  const key = ratingKeys.video(lessonId);
  return useMutation({
    mutationFn: (stars: number) => rateVideo(lessonId, stars),
    onMutate: async (stars) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<VideoRating>(key);
      if (before) queryClient.setQueryData<VideoRating>(key, withMyStars(before, stars));
      return { before };
    },
    onError: (_error, _stars, context) => {
      if (context?.before) queryClient.setQueryData<VideoRating>(key, context.before);
    },
    onSuccess: (rating) => {
      queryClient.setQueryData<VideoRating>(key, rating);
      void queryClient.invalidateQueries({ queryKey: ratingKeys.totals });
    },
  });
}
