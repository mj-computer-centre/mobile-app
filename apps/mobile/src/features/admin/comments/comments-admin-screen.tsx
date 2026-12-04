import type { AdminCommentFilter } from '@mcc/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { routes } from '@/lib/routes';
import {
  AppText,
  EmptyState,
  ErrorState,
  ListGroup,
  Screen,
  SegmentedControl,
  SkeletonRows,
  spacing,
  type IconName,
} from '@/ui';

import { AdminThreadRow } from './components/admin-thread-row';
import { useAdminCommentCounts, useAdminCommentThreads } from './hooks';

const EMPTY: Record<AdminCommentFilter, { icon: IconName; title: string; message: string }> = {
  unanswered: {
    icon: 'check-circle-outline',
    title: 'Nothing waits for a reply',
    message:
      'A student’s comment or private doubt shows here until someone from the centre replies.',
  },
  reported: {
    icon: 'flag-outline',
    title: 'No reported comments',
    message:
      'When a student reports a comment it shows here. Three reports hide it until you have looked.',
  },
  private: {
    icon: 'lock-outline',
    title: 'No private doubts',
    message: 'Doubts students ask the teacher privately show here.',
  },
  all: {
    icon: 'comment-text-multiple-outline',
    title: 'No comments yet',
    message: 'Students write them under videos, and under tests once they have closed.',
  },
};

const count = (label: string, value: number | undefined) => (value ? `${label} ${value}` : label);

/**
 * Every comment thread, for staff: what waits for a reply first, what was reported, the
 * private doubts, and everything. Opening a thread is where staff reply, hide, pin and delete.
 */
export function CommentsAdminScreen() {
  const [filter, setFilter] = useState<AdminCommentFilter>('unanswered');
  const threads = useAdminCommentThreads(filter);
  const counts = useAdminCommentCounts();
  // Read once when the screen opens: enough for "2 hours ago".
  const [now] = useState(() => Date.now());
  const empty = EMPTY[filter];

  return (
    <Screen
      edges={[]}
      refreshing={threads.isRefetching}
      onRefresh={() => {
        void threads.refetch();
        void counts.refetch();
      }}>
      <View style={{ gap: spacing.md }}>
        <AppText color="textMuted">
          Doubts and comments students write under videos and tests. Open one to reply; your reply
          carries a “Centre” badge and the student is notified.
        </AppText>
        <SegmentedControl
          accessibilityLabel="Which comments to show"
          segments={[
            { value: 'unanswered', label: count('To answer', counts.data?.unanswered) },
            { value: 'reported', label: count('Reported', counts.data?.reported) },
            { value: 'private', label: 'Private' },
            { value: 'all', label: 'All' },
          ]}
          value={filter}
          onChange={setFilter}
        />
      </View>

      {!threads.data ? (
        threads.isError ? (
          <ErrorState error={threads.error} onRetry={() => void threads.refetch()} />
        ) : (
          <SkeletonRows count={4} />
        )
      ) : threads.data.length === 0 ? (
        <EmptyState icon={empty.icon} title={empty.title} message={empty.message} />
      ) : (
        <ListGroup>
          {threads.data.map((thread) => (
            <AdminThreadRow
              key={thread.id}
              thread={thread}
              now={now}
              onPress={() => router.push(routes.commentThread(thread.id))}
            />
          ))}
        </ListGroup>
      )}
    </Screen>
  );
}
