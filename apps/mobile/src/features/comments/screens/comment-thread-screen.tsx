import { router, Stack } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useMarkThreadRead } from '@/features/notifications';
import { routes } from '@/lib/routes';
import {
  AppText,
  Button,
  Card,
  EmptyState,
  ErrorState,
  IconChip,
  LoadingState,
  Screen,
  spacing,
} from '@/ui';

import { ThreadList } from '../components/thread-list';
import { useCommentThread } from '../hooks';

/**
 * One thread by itself: what a notification opens, and what staff answer from. It says which
 * video or test the thread is on, shows every reply with the reply box ready, and picks out the
 * comment the notification was about. Opening it reads the notifications about the thread.
 */
export function CommentThreadScreen({
  commentId,
  focusCommentId,
}: {
  /** Any comment of the thread. */
  commentId: string;
  /** The reply to pick out: the one a notification was about. */
  focusCommentId?: string | undefined;
}) {
  const thread = useCommentThread(commentId);
  const markRead = useMarkThreadRead();
  // Read once when the screen opens: enough for "2 hours ago".
  const [now] = useState(() => Date.now());

  const threadId = thread.data?.thread.comment.id;
  const readThread = useEffectEvent((id: string) => markRead.mutate(id));
  useEffect(() => {
    if (threadId) readThread(threadId);
  }, [threadId]);

  if (thread.isPending) return <LoadingState />;
  if (thread.isError && !thread.data)
    return <ErrorState error={thread.error} onRetry={() => void thread.refetch()} />;
  const view = thread.data;
  if (!view) {
    return (
      <EmptyState
        icon="comment-off-outline"
        title="This comment is no longer here"
        message="It may have been deleted or hidden."
        action={{
          label: 'Back to notifications',
          onPress: () => router.replace(routes.notifications),
        }}
      />
    );
  }

  const onVideo = view.target.type === 'lesson';
  const { courseId } = view;
  const openTarget = onVideo
    ? courseId
      ? () => router.push(routes.lesson(courseId, view.target.id))
      : undefined
    : () => router.push(routes.test(view.target.id));

  return (
    <Screen edges={[]} refreshing={thread.isRefetching} onRefresh={() => void thread.refetch()}>
      <Stack.Screen
        options={{ title: view.thread.comment.isPrivate ? 'Private doubt' : 'Comment' }}
      />
      <Card>
        <View style={styles.context}>
          <IconChip name={onVideo ? 'play-circle-outline' : 'clipboard-text-clock-outline'} />
          <View style={styles.contextText}>
            <AppText variant="caption" color="textMuted">
              {onVideo ? 'On the video' : 'On the test'}
            </AppText>
            <AppText variant="subheading" numberOfLines={2}>
              {view.targetTitle || (onVideo ? 'A video' : 'A test')}
            </AppText>
          </View>
        </View>
        {openTarget ? (
          <View style={styles.open}>
            <Button
              label={onVideo ? 'Open the video' : 'Open the test'}
              iconAfter="arrow-right"
              variant="secondary"
              compact
              onPress={openTarget}
            />
          </View>
        ) : null}
      </Card>

      <ThreadList threads={[view.thread]} now={now} focusCommentId={focusCommentId} startOpen />
    </Screen>
  );
}

const styles = StyleSheet.create({
  context: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  contextText: { flex: 1, gap: 2, minWidth: 0 },
  open: { alignSelf: 'flex-start', marginTop: spacing.md },
});
