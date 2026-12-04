import { formatAgo, type Comment } from '@mcc/shared';
import { StyleSheet, View } from 'react-native';

import { AppText, Avatar, Badge, Button, IconButton, spacing, useTheme } from '@/ui';

const reports = (count: number) => `${count} report${count === 1 ? '' : 's'}`;

/**
 * One comment or reply: who wrote it (the centre's staff carry a "Centre" badge), when, what
 * state it is in, and the words. "Reply" and the "more" button are offered when the page that
 * shows it passes them in.
 */
export function CommentCard({
  comment,
  now,
  viewerIsStaff,
  isReply = false,
  highlighted = false,
  onReply,
  onMore,
}: {
  comment: Comment;
  /** When the list was opened, for "2 hours ago". */
  now: number;
  viewerIsStaff: boolean;
  isReply?: boolean;
  /** The comment a notification was about. */
  highlighted?: boolean;
  onReply?: (() => void) | undefined;
  onMore?: (() => void) | undefined;
}) {
  const { colors } = useTheme();
  const when = `${formatAgo(comment.createdAt, now)}${comment.editedAt ? ' · edited' : ''}`;
  const flagged =
    comment.isPinned ||
    (comment.isPrivate && !isReply) ||
    comment.isHidden ||
    (viewerIsStaff && comment.openReports > 0);

  return (
    <View
      style={[
        styles.card,
        isReply && styles.reply,
        // The comment a notification was about: a bar in the Enter key's colour down its side.
        highlighted && {
          backgroundColor: colors.surfaceMuted,
          borderLeftWidth: 4,
          borderLeftColor: colors.accent,
        },
      ]}>
      <Avatar name={comment.authorName} size={isReply ? 30 : 38} />
      <View style={styles.main}>
        <View style={styles.nameLine}>
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.name}>
            {comment.authorName}
          </AppText>
          {comment.authorIsStaff ? (
            <Badge label="Centre" tone="primary" icon="shield-check-outline" />
          ) : comment.isMine ? (
            <Badge label="You" tone="neutral" />
          ) : null}
        </View>
        <AppText variant="caption" color="textFaint">
          {when}
        </AppText>

        {flagged ? (
          <View style={styles.flags}>
            {comment.isPinned ? <Badge label="Pinned" tone="accent" icon="pin-outline" /> : null}
            {comment.isPrivate && !isReply ? (
              <Badge label="Private" tone="warning" icon="lock-outline" />
            ) : null}
            {comment.isHidden ? (
              <Badge label="Hidden" tone="danger" icon="eye-off-outline" />
            ) : null}
            {viewerIsStaff && comment.openReports > 0 ? (
              <Badge label={reports(comment.openReports)} tone="danger" icon="flag-outline" />
            ) : null}
          </View>
        ) : null}

        <AppText selectable style={styles.body}>
          {comment.body}
        </AppText>

        {comment.isHidden ? (
          <AppText variant="caption" color="textMuted">
            {viewerIsStaff
              ? 'Students do not see this comment.'
              : 'Only you and the centre see this. It was hidden, or reported and waits for the centre to check it.'}
          </AppText>
        ) : comment.isPrivate && !isReply ? (
          <AppText variant="caption" color="textMuted">
            {viewerIsStaff
              ? 'Asked privately: only this student and staff see this thread.'
              : 'Asked privately: only you and the centre see this thread.'}
          </AppText>
        ) : comment.reportedByMe ? (
          <AppText variant="caption" color="textMuted">
            You reported this comment.
          </AppText>
        ) : null}

        {onReply || onMore ? (
          <View style={styles.actions}>
            {onReply ? (
              <Button
                label="Reply"
                icon="reply-outline"
                variant="ghost"
                compact
                onPress={onReply}
              />
            ) : null}
            {onMore ? (
              <IconButton
                icon="dots-horizontal"
                label={`More actions for the comment by ${comment.authorName}`}
                onPress={onMore}
              />
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  // A reply sits in from its comment, under the comment's words.
  reply: { paddingLeft: spacing.lg + 38 + spacing.md, paddingVertical: spacing.sm },
  main: { flex: 1, minWidth: 0, gap: 2 },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flexShrink: 1 },
  flags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  body: { marginTop: spacing.xs },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
    marginLeft: -spacing.sm,
  },
});
