import type { AdminCommentFilter } from '@mcc/shared';
import { useQuery } from '@tanstack/react-query';

import { commentsKeys } from '@/features/comments';

import { fetchAdminCommentCounts, fetchAdminCommentThreads } from './api';

/**
 * Keys of the staff's views of comments. They sit under the comments feature's own key, so a
 * reply, a hide or a delete made anywhere refreshes these lists too.
 */
export const adminCommentKeys = {
  threads: (filter: AdminCommentFilter) => [...commentsKeys.all, 'admin', filter] as const,
  counts: [...commentsKeys.all, 'admin-counts'] as const,
};

export function useAdminCommentThreads(filter: AdminCommentFilter) {
  return useQuery({
    queryKey: adminCommentKeys.threads(filter),
    queryFn: () => fetchAdminCommentThreads(filter),
    staleTime: 15_000,
  });
}

export function useAdminCommentCounts() {
  return useQuery({
    queryKey: adminCommentKeys.counts,
    queryFn: fetchAdminCommentCounts,
    staleTime: 30_000,
  });
}
