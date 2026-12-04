import { toAppError } from '@mcc/shared';
import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

/**
 * A browser tells React Query when its tab is hidden; a phone does not, so the app's own state
 * is passed on. With it, whatever is asked for on a timer (the bell's unread count, once a
 * minute) stops while the app is in the background, and is asked for once when it comes back.
 * Nothing else refetches on return: `refetchOnWindowFocus` is off below, and a query opts in.
 */
function followAppState(): void {
  if (Platform.OS === 'web') return;
  focusManager.setEventListener((setFocused) => {
    const subscription = AppState.addEventListener('change', (state) => {
      setFocused(state === 'active');
    });
    return () => subscription.remove();
  });
}

export function createQueryClient(): QueryClient {
  followAppState();
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Course content changes a few times a week; a minute of freshness saves data on
        // slow connections without making new lessons feel late.
        staleTime: 60_000,
        gcTime: 30 * 60_000,
        // Retry only dropped connections; a permission error will not fix itself.
        retry: (failureCount, error) => failureCount < 2 && toAppError(error).code === 'network',
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: false,
      },
    },
  });
}
