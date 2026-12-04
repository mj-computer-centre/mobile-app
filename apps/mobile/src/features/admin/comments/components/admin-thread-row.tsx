import { formatAgo, type AdminCommentThread } from '@mcc/shared';
import { Pressable, StyleSheet, View, type PressableStateCallbackType } from 'react-native';

import { AppText, Avatar, Badge, Icon, spacing, useTheme } from '@/ui';

type RowState = PressableStateCallbackType & { hovered?: boolean };

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/**
 * One thread in the staff list: who asked, the start of what they wrote, where it is, and what
 * it needs (a reply, a look at its reports). Pressing it opens the thread to answer.
 */
export function AdminThreadRow({
  thread,
  now,
  onPress,
}: {
  thread: AdminCommentThread;
  /** When the list was opened, for "2 hours ago". */
  now: number;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const where = `${thread.target.type === 'lesson' ? 'Video' : 'Test'}: ${thread.targetTitle || 'untitled'}`;
  const replies =
    thread.replyCount === 0
      ? 'No replies'
      : `${thread.replyCount} repl${thread.replyCount === 1 ? 'y' : 'ies'}`;
  const needsReply = !thread.authorIsStaff && !thread.staffReplied && !thread.isHidden;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${thread.authorName}: ${thread.body}. ${where}. ${replies}`}
      accessibilityHint="Opens the thread"
      onPress={onPress}
      android_ripple={{ color: colors.surfaceMuted }}
      style={(state: RowState) => [
        styles.row,
        (state.pressed || state.hovered) && { backgroundColor: colors.surfaceMuted },
      ]}>
      <Avatar name={thread.authorName} size={40} />
      <View style={styles.text}>
        <View style={styles.nameLine}>
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.name}>
            {thread.authorName}
          </AppText>
          <AppText variant="caption" color="textFaint">
            {formatAgo(thread.lastActivityAt, now)}
          </AppText>
        </View>
        <AppText numberOfLines={2}>{thread.body}</AppText>
        <AppText variant="caption" color="textMuted" numberOfLines={1}>
          {where} · {replies}
        </AppText>
        <View style={styles.flags}>
          {thread.openReports > 0 ? (
            <Badge label={plural(thread.openReports, 'report')} tone="danger" icon="flag-outline" />
          ) : null}
          {thread.isHidden ? <Badge label="Hidden" tone="danger" icon="eye-off-outline" /> : null}
          {thread.isPrivate ? <Badge label="Private" tone="warning" icon="lock-outline" /> : null}
          {thread.isPinned ? <Badge label="Pinned" tone="accent" icon="pin-outline" /> : null}
          {needsReply ? (
            <Badge label="Needs a reply" tone="primary" icon="reply-outline" />
          ) : thread.staffReplied ? (
            <Badge label="Answered" tone="success" icon="check" />
          ) : null}
        </View>
      </View>
      <Icon name="chevron-right" color="textFaint" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  text: { flex: 1, gap: 2, minWidth: 0 },
  nameLine: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  name: { flexShrink: 1 },
  flags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
});
