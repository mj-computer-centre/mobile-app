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
  SectionHeader,
  SkeletonRows,
  spacing,
} from '@/ui';

import { MessageRow } from '../components/message-row';
import { NotificationRow } from '../components/notification-row';
import {
  useCentreMessages,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from '../hooks';

// The bell shows this many of the centre's messages; older ones are news no longer.
const MESSAGES_SHOWN = 10;

/**
 * What the bell opens: the centre's messages to everyone, then the person's notifications,
 * newest first, unread ones marked. Pressing one reads it and opens it.
 */
export function NotificationsScreen() {
  const notifications = useNotifications();
  const messages = useCentreMessages();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const staff = useStaffRole() !== null;
  // Read once when the screen opens: enough for "2 hours ago", and it keeps the clock out of
  // rendering.
  const [now] = useState(() => Date.now());

  const list = notifications.data;
  const centre = messages.data?.slice(0, MESSAGES_SHOWN) ?? [];
  const unread =
    (list ? unreadCount(list) : 0) + (messages.data?.filter((item) => !item.isRead).length ?? 0);

  const open = (notification: AppNotification) => {
    if (notification.readAt === null) markRead.mutate(notification.id);
    router.push(routes.commentThread(notification.threadId, notification.commentId));
  };

  return (
    <Screen
      edges={[]}
      refreshing={notifications.isRefetching || messages.isRefetching}
      onRefresh={() => {
        void notifications.refetch();
        void messages.refetch();
      }}>
      {!list ? (
        notifications.isError ? (
          <ErrorState error={notifications.error} onRetry={() => void notifications.refetch()} />
        ) : (
          <SkeletonRows count={4} />
        )
      ) : list.length === 0 && centre.length === 0 ? (
        <EmptyState
          icon="bell-outline"
          title="No notifications yet"
          message={
            staff
              ? 'When a student comments, asks a doubt or reports a comment, it shows here. So do the messages you send to every student.'
              : 'When the centre sends a message, or someone replies to your comment, it shows here.'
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
          {centre.length > 0 ? (
            <View style={styles.list}>
              <SectionHeader title="From the centre" description="Messages to every student." />
              <ListGroup>
                {centre.map((message) => (
                  <MessageRow
                    key={message.id}
                    message={message}
                    now={now}
                    onPress={() => router.push(routes.message(message.id))}
                  />
                ))}
              </ListGroup>
            </View>
          ) : null}
          {list.length > 0 ? (
            <View style={styles.list}>
              {centre.length > 0 ? <SectionHeader title="Comments and replies" /> : null}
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
          ) : null}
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
