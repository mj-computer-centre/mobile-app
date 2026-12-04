import { unreadCount, type AppNotification } from '@mcc/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useStaffRole } from '@/features/auth';
import { routes } from '@/lib/routes';
import {
  AppText,
  Button,
  EmptyState,
  ErrorState,
  ListGroup,
  Screen,
  SkeletonRows,
  spacing,
} from '@/ui';

import { NotificationRow } from '../components/notification-row';
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications } from '../hooks';

/**
 * What the bell opens: the person's notifications, newest first, unread ones marked. Pressing
 * one reads it and opens the comment it is about.
 */
export function NotificationsScreen() {
  const notifications = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const staff = useStaffRole() !== null;
  // Read once when the screen opens: enough for "2 hours ago", and it keeps the clock out of
  // rendering.
  const [now] = useState(() => Date.now());

  const list = notifications.data;
  const unread = list ? unreadCount(list) : 0;

  const open = (notification: AppNotification) => {
    if (notification.readAt === null) markRead.mutate(notification.id);
    router.push(routes.commentThread(notification.threadId, notification.commentId));
  };

  return (
    <Screen
      edges={[]}
      refreshing={notifications.isRefetching}
      onRefresh={() => void notifications.refetch()}>
      {!list ? (
        notifications.isError ? (
          <ErrorState error={notifications.error} onRetry={() => void notifications.refetch()} />
        ) : (
          <SkeletonRows count={4} />
        )
      ) : list.length === 0 ? (
        <EmptyState
          icon="bell-outline"
          title="No notifications yet"
          message={
            staff
              ? 'When a student comments, asks a doubt or reports a comment, it shows here.'
              : 'When the centre or another student replies to your comment, it shows here.'
          }
        />
      ) : (
        <View style={styles.list}>
          <View style={styles.heading}>
            <AppText color="textMuted" style={styles.grow}>
              {unread > 0 ? `${unread} unread` : 'You have read them all.'}
            </AppText>
            {unread > 0 ? (
              <Button
                label="Mark all as read"
                icon="check-all"
                variant="secondary"
                compact
                loading={markAll.isPending}
                onPress={() => markAll.mutate()}
              />
            ) : null}
          </View>
          <ListGroup>
            {list.map((notification) => (
              <NotificationRow
                key={notification.id}
                notification={notification}
                now={now}
                onPress={() => open(notification)}
              />
            ))}
          </ListGroup>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 40 },
  grow: { flex: 1 },
});
