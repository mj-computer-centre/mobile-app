import { formatAgo, type CentreMessage } from '@mcc/shared';
import { Pressable, StyleSheet, View, type PressableStateCallbackType } from 'react-native';

import { AppText, Icon, IconChip, spacing, useTheme } from '@/ui';

type RowState = PressableStateCallbackType & { hovered?: boolean };

/**
 * A message from the centre in the bell's list: its heading, its first lines and how long ago.
 * An unread one has a dot and a heavier line, as a notification does; pressing it opens it.
 */
export function MessageRow({
  message,
  now,
  onPress,
}: {
  message: CentreMessage;
  /** The time the list was opened, for "2 hours ago". */
  now: number;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const unread = !message.isRead;
  const ago = formatAgo(message.createdAt, now);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${unread ? 'Unread. ' : ''}From the centre: ${message.title}. ${ago}`}
      accessibilityHint="Opens the message"
      onPress={onPress}
      android_ripple={{ color: colors.surfaceMuted }}
      style={(state: RowState) => [
        styles.row,
        unread && { backgroundColor: colors.accentSoft },
        (state.pressed || state.hovered) && { backgroundColor: colors.surfaceMuted },
      ]}>
      <IconChip name="bullhorn-outline" tone="accent" />
      <View style={styles.text}>
        <AppText variant={unread ? 'bodyStrong' : 'body'} numberOfLines={2}>
          {message.title}
        </AppText>
        {message.body ? (
          <AppText variant="caption" color="textMuted" numberOfLines={2}>
            {message.body}
          </AppText>
        ) : null}
        <AppText variant="caption" color="textFaint">
          {`From the centre · ${ago}`}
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
