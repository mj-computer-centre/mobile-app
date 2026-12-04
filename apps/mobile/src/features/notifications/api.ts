import { toAppNotification, type AppNotification, type NotificationRow } from '@mcc/shared';

import { run, runVoid } from '@/lib/data';
import { supabase } from '@/lib/supabase';

/** The bell's list, newest first: the caller's last 50 notifications. */
export async function fetchNotifications(): Promise<AppNotification[]> {
  const rows = (await run(
    supabase().rpc('my_notifications', { p_limit: 50 }),
  )) as unknown as NotificationRow[];
  return rows.map(toAppNotification);
}

/** The number on the bell. */
export async function fetchUnreadCount(): Promise<number> {
  return run(supabase().rpc('my_unread_notification_count'));
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  await runVoid(supabase().rpc('mark_notification_read', { p_notification_id: notificationId }));
}

/** Reads every notification about one thread: called when the thread is opened. */
export async function markThreadNotificationsRead(threadId: string): Promise<void> {
  await runVoid(supabase().rpc('mark_thread_notifications_read', { p_thread_id: threadId }));
}

export async function markAllNotificationsRead(): Promise<void> {
  await runVoid(supabase().rpc('mark_all_notifications_read'));
}
