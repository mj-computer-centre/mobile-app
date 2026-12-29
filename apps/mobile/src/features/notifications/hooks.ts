import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useIsSignedIn } from '@/features/auth';
import { devBypass } from '@/lib/dev-bypass';

import {
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
  markThreadNotificationsRead,
} from './api';
import {
  fetchCentreMessages,
  fetchUnreadMessageCount,
  markAllMessagesRead,
  markMessageRead,
} from './messages-api';

/**
 * Query keys for the bell. Under 'notifications', not 'catalog': they carry other people's
 * names and words, so they are never written to the on-device cache (lib/query-persister.ts).
 */
export const notificationsKeys = {
  all: ['notifications'] as const,
  list: ['notifications', 'list'] as const,
  unread: ['notifications', 'unread'] as const,
  /** The centre's messages to everyone (and whether the caller has read each). */
  messages: ['notifications', 'messages'] as const,
  unreadMessages: ['notifications', 'messages', 'unread'] as const,
};

export function useNotifications() {
  return useQuery({
    queryKey: notificationsKeys.list,
    queryFn: fetchNotifications,
    staleTime: 15_000,
  });
}

/**
 * How many are unread, for the bell. There is no push yet, so it asks again every minute while
 * the app or the browser tab is in front, and once when it comes back to the front; never in
 * the background (lib/query-client.ts passes the phone's state on). Each ask is one small
 * request straight to the database, which reads only the unread rows: about 1 KB and a third of
 * a millisecond, so a few hundred students with the app open cost the free plan nothing that
 * matters. The demo has nothing to ask.
 */
export function useUnreadNotificationCount() {
  const signedIn = useIsSignedIn();
  return useQuery({
    queryKey: notificationsKeys.unread,
    queryFn: fetchUnreadCount,
    enabled: signedIn,
    staleTime: 30_000,
    refetchInterval: devBypass ? false : 60_000,
    refetchOnWindowFocus: !devBypass,
  });
}

export function useCentreMessages() {
  return useQuery({
    queryKey: notificationsKeys.messages,
    queryFn: fetchCentreMessages,
    staleTime: 30_000,
  });
}

/** How many of the centre's messages are unread: asked as often as the bell's own count. */
export function useUnreadMessageCount() {
  const signedIn = useIsSignedIn();
  return useQuery({
    queryKey: notificationsKeys.unreadMessages,
    queryFn: fetchUnreadMessageCount,
    enabled: signedIn,
    staleTime: 30_000,
    refetchInterval: devBypass ? false : 60_000,
    refetchOnWindowFocus: !devBypass,
  });
}

/** The number on the bell: replies and comments, and the centre's messages. */
export function useBellCount(): number {
  const notifications = useUnreadNotificationCount().data ?? 0;
  const messages = useUnreadMessageCount().data ?? 0;
  return notifications + messages;
}

function useRefreshNotifications(): () => Promise<void> {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: notificationsKeys.all });
}

export function useMarkNotificationRead() {
  const refresh = useRefreshNotifications();
  return useMutation({ mutationFn: markNotificationRead, onSuccess: refresh });
}

/** Opening a thread reads the notifications about it, however the thread was reached. */
export function useMarkThreadRead() {
  const refresh = useRefreshNotifications();
  return useMutation({ mutationFn: markThreadNotificationsRead, onSuccess: refresh });
}

/** "Mark all as read" reads the centre's messages too. */
export function useMarkAllNotificationsRead() {
  const refresh = useRefreshNotifications();
  return useMutation({
    mutationFn: () => Promise.all([markAllNotificationsRead(), markAllMessagesRead()]),
    onSuccess: refresh,
  });
}

export function useMarkMessageRead() {
  const refresh = useRefreshNotifications();
  return useMutation({ mutationFn: markMessageRead, onSuccess: refresh });
}
