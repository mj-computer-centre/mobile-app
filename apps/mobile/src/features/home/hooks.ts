import { useQuery } from '@tanstack/react-query';

import { fetchHomeNotices } from './api';

export const homeKeys = {
  all: ['home'] as const,
  notices: ['home', 'notices'] as const,
};

/**
 * The centre's notices. Asked for again when the app or the tab comes back to the front (at
 * most once a minute), so "today's class" is there for a student who never closes the app.
 */
export function useHomeNotices() {
  return useQuery({
    queryKey: homeKeys.notices,
    queryFn: fetchHomeNotices,
    refetchOnWindowFocus: true,
  });
}
