import { formatAgo, notificationTitle, type AppNotification } from '@mcc/shared';
import { Pressable, StyleSheet, View, type PressableStateCallbackType } from 'react-native';

import { AppText, Icon, IconChip, spacing, useTheme, type IconName, type Tone } from '@/ui';

type RowState = PressableStateCallbackType & { hovered?: boolean };

function look(notification: AppNotification): { icon: IconName; tone: Tone } {
  switch (notification.kind) {
    case 'comment_reported':
      return { icon: 'flag-outline', tone: 'danger' };
    case 'comment_reply':
      return { icon: 'reply-outline', tone: notification.actorIsStaff ? 'accent' : 'primary' };
    case 'comment_new':
      return notification.isPrivate
        ? { icon: 'lock-outline', tone: 'warning' }
        : { icon: 'comment-question-outline', tone: 'primary' };
    default:
      return { icon: 'bell-outline', tone: 'neutral' };
  }
}

/**
 * One notification: what happened, the start of the comment, and how long ago. An unread one
 * has a dot and a heavier line; pressing it opens the comment.
 */
export function NotificationRow({
  notification,
  now,
  onPress,
}: {
  notification: AppNotification;
  /** The time the list was opened, for "2 hours ago". */
  now: number;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const unread = notification.readAt === null;
  const title = notificationTitle(notification);
  const { icon, tone } = look(notification);
  const ago = formatAgo(notification.createdAt, now);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${unread ? 'Unread. ' : ''}${title}. ${notification.snippet}. ${ago}`}
      accessibilityHint="Opens the comment"
      onPress={onPress}
      android_ripple={{ color: colors.surfaceMuted }}
      style={(state: RowState) => [
        styles.row,
        unread && { backgroundColor: colors.primarySoft },
        (state.pressed || state.hovered) && { backgroundColor: colors.surfaceMuted },
      ]}>
      <IconChip name={icon} tone={tone} />
      <View style={styles.text}>
        <AppText variant={unread ? 'bodyStrong' : 'body'} numberOfLines={3}>
          {title}
        </AppText>
        {notification.snippet ? (
          <AppText variant="caption" color="textMuted" numberOfLines={2}>
            “{notification.snippet}”
          </AppText>
        ) : null}
        <AppText variant="caption" color="textFaint">
          {ago}
        </AppText>
      </View>
      {unread ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={[styles.dot, { backgroundColor: colors.accent }]}
        />
      ) : (
        <Icon name="chevron-right" color="textFaint" />
      )}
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
  dot: { width: 10, height: 10, borderRadius: 5, marginHorizontal: 6 },
});
