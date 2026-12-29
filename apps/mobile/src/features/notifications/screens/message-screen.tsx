import { formatDateTime } from '@mcc/shared';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { routes } from '@/lib/routes';
import {
  AppText,
  Card,
  EmptyState,
  ErrorState,
  IconChip,
  Screen,
  SkeletonRows,
  spacing,
} from '@/ui';

import { useCentreMessages, useMarkMessageRead } from '../hooks';

/**
 * One message from the centre, in full: what pressing it on Home, in the bell, or in the
 * phone's notification opens. Opening it reads it.
 */
export function MessageScreen({ messageId }: { messageId: string }) {
  const messages = useCentreMessages();
  const { mutate: markRead } = useMarkMessageRead();
  const message = messages.data?.find((item) => item.id === messageId);
  const unread = message !== undefined && !message.isRead;

  useEffect(() => {
    if (unread) markRead(messageId);
  }, [unread, messageId, markRead]);

  return (
    <Screen edges={[]} refreshing={messages.isRefetching} onRefresh={() => void messages.refetch()}>
      {!messages.data ? (
        messages.isError ? (
          <ErrorState error={messages.error} onRetry={() => void messages.refetch()} />
        ) : (
          <SkeletonRows count={2} />
        )
      ) : !message ? (
        <EmptyState
          icon="message-off-outline"
          title="This message is no longer here"
          message="The centre may have taken it down."
          action={{
            label: 'All notifications',
            onPress: () => router.replace(routes.notifications),
          }}
        />
      ) : (
        <Card style={styles.card}>
          <View style={styles.from}>
            <IconChip name="bullhorn-outline" tone="accent" />
            <View style={styles.grow}>
              <AppText variant="label">From the centre</AppText>
              <AppText variant="caption" color="textMuted">
                {formatDateTime(message.createdAt)}
              </AppText>
            </View>
          </View>
          <AppText variant="title" accessibilityRole="header">
            {message.title}
          </AppText>
          {message.body ? <AppText selectable>{message.body}</AppText> : null}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.lg },
  from: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1 },
});
