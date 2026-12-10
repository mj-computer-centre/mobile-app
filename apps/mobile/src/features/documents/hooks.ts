import { useQuery } from '@tanstack/react-query';

import { fetchDocuments } from './api';

export const documentsKeys = {
  all: ['documents'] as const,
  list: ['documents', 'list'] as const,
};

/**
 * The centre's documents. Asked for again when the app comes back to the front, so a time
 * table added this morning is there without closing the app.
 */
export function useDocuments() {
  return useQuery({
    queryKey: documentsKeys.list,
    queryFn: fetchDocuments,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });
}
