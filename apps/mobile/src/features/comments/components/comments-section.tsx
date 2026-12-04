import { COMMENTS_PAGE_SIZE, type CommentTarget } from '@mcc/shared';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useStaffRole } from '@/features/auth';
import {
  AppText,
  Badge,
  Button,
  Card,
  Icon,
  Notice,
  SectionHeader,
  SkeletonRows,
  spacing,
} from '@/ui';

import { useCommentActions, useCommentFeed } from '../hooks';
import { CommentComposer } from './comment-composer';
import { HiddenPeople } from './hidden-people';
import { ThreadList } from './thread-list';

const comments = (count: number) => `${count} comment${count === 1 ? '' : 's'}`;

/**
 * The comments of a video or a test, on its page: write one (or ask the teacher privately),
 * read the others, reply. The database decides who sees what; `lockedMessage` only saves a
 * request when the page already knows comments are not open (a test that has not closed).
 */
export function CommentsSection({
  target,
  courseId,
  lockedMessage,
  collapsible = false,
}: {
  target: CommentTarget;
  /** The course a video was opened in, kept with a new comment for its notifications. */
  courseId?: string | undefined;
  /** Why students cannot comment here yet. Staff always can. */
  lockedMessage?: string | null | undefined;
  /** Starts folded under its heading: on a phone's video page, where the next videos follow. */
  collapsible?: boolean;
}) {
  const viewerIsStaff = useStaffRole() !== null;
  const locked = Boolean(lockedMessage) && !viewerIsStaff;
  const [open, setOpen] = useState(!collapsible);
  const [writing, setWriting] = useState(false);
  const [limit, setLimit] = useState(COMMENTS_PAGE_SIZE);
  // Read once when the page opens: enough for "2 hours ago", and it keeps the clock out of
  // rendering.
  const [now] = useState(() => Date.now());
  const feed = useCommentFeed(target, limit, !locked);
  const { post } = useCommentActions();
  const total = feed.data?.commentTotal;
  const description = viewerIsStaff
    ? 'Students’ doubts and comments. Your replies carry a “Centre” badge.'
    : 'Ask a doubt or share a thought. The centre and other students can reply.';

  const heading = collapsible ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Comments${total ? `, ${total}` : ''}`}
      accessibilityState={{ expanded: open }}
      onPress={() => setOpen(!open)}
      style={({ pressed }) => [styles.fold, pressed && styles.pressed]}>
      <Icon name="comment-text-multiple-outline" size={22} color="primary" />
      <AppText variant="heading" style={styles.grow}>
        Comments
      </AppText>
      {total ? (
        // A badge keeps to the top of its box; the box sits on the row's middle line.
        <View>
          <Badge label={String(total)} tone="primary" />
        </View>
      ) : null}
      <Icon name={open ? 'chevron-up' : 'chevron-down'} color="textMuted" />
    </Pressable>
  ) : (
    <SectionHeader
      title={total ? `Comments (${total})` : 'Comments'}
      description={locked ? undefined : description}
    />
  );

  return (
    <View style={styles.section}>
      {heading}
      {!open ? null : locked ? (
        <Notice tone="neutral" icon="lock-clock">
          {lockedMessage}
        </Notice>
      ) : (
        <>
          {collapsible ? (
            <AppText variant="caption" color="textMuted">
              {description}
            </AppText>
          ) : null}
          {viewerIsStaff && lockedMessage ? (
            <Notice tone="neutral" icon="lock-clock">
              {`Students do not see these yet. ${lockedMessage}`}
            </Notice>
          ) : null}

          {writing ? (
            <Card>
              <CommentComposer
                label={viewerIsStaff ? 'Comment as the centre' : 'Your doubt or comment'}
                placeholder={
                  target.type === 'lesson'
                    ? 'What would you like to ask about this video?'
                    : 'What would you like to ask about this test?'
                }
                submitLabel="Post"
                allowPrivate={!viewerIsStaff}
                autoFocus
                onSubmit={async (body, isPrivate) => {
                  await post.mutateAsync({ target, body, isPrivate, courseId });
                  setWriting(false);
                }}
                onCancel={() => setWriting(false)}
              />
            </Card>
          ) : (
            <View style={styles.start}>
              <Button
                label={viewerIsStaff ? 'Write a comment' : 'Ask a doubt or comment'}
                icon="comment-plus-outline"
                variant="secondary"
                onPress={() => setWriting(true)}
              />
            </View>
          )}

          {!feed.data ? (
            feed.isError ? (
              <Notice
                tone="danger"
                title="The comments could not be loaded"
                action={
                  <Button
                    label="Try again"
                    variant="secondary"
                    compact
                    onPress={() => void feed.refetch()}
                  />
                }
              />
            ) : (
              <SkeletonRows count={2} />
            )
          ) : feed.data.threads.length === 0 ? (
            <AppText color="textMuted">
              {viewerIsStaff
                ? 'No comments here yet.'
                : 'No comments yet. Be the first to ask a doubt.'}
            </AppText>
          ) : (
            <>
              <ThreadList threads={feed.data.threads} now={now} />
              {feed.data.threadTotal > feed.data.threads.length ? (
                <View style={styles.start}>
                  <Button
                    label={`Show more (${comments(feed.data.threadTotal - feed.data.threads.length)})`}
                    icon="chevron-down"
                    variant="ghost"
                    compact
                    loading={feed.isPlaceholderData}
                    onPress={() => setLimit(limit + COMMENTS_PAGE_SIZE)}
                  />
                </View>
              ) : null}
            </>
          )}
          {viewerIsStaff ? null : <HiddenPeople />}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  fold: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  pressed: { opacity: 0.6 },
  grow: { flex: 1 },
  start: { alignSelf: 'flex-start' },
});
