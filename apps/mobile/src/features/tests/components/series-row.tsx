import type { SeriesProgress } from '@mcc/shared';
import { Pressable, StyleSheet, View, type PressableStateCallbackType } from 'react-native';

import { AppText, Badge, Icon, IconChip, ProgressBar, PulseDot, spacing, useTheme } from '@/ui';

type RowState = PressableStateCallbackType & { hovered?: boolean };

/** "3 of 10 done", or "10 tests" before the student has taken any. */
export function seriesDoneLine(progress: SeriesProgress): string {
  if (progress.done === 0) return `${progress.total} test${progress.total === 1 ? '' : 's'}`;
  return `${progress.done} of ${progress.total} done`;
}

/** One test series in a list: its name, how far the student has got, and whether a test is open. */
export function SeriesRow({
  title,
  progress,
  onPress,
}: {
  title: string;
  progress: SeriesProgress;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const line = seriesDoneLine(progress);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. Test series. ${line}${progress.openNow > 0 ? `. ${progress.openNow} open now` : ''}`}
      accessibilityHint="Opens the series"
      onPress={onPress}
      android_ripple={{ color: colors.surfaceMuted }}
      style={(state: RowState) => [
        styles.row,
        (state.pressed || state.hovered) && { backgroundColor: colors.surfaceMuted },
      ]}>
      <IconChip name="format-list-numbered" tone="primary" />
      <View style={styles.text}>
        <AppText variant="subheading" numberOfLines={2}>
          {title}
        </AppText>
        <View style={styles.status}>
          {progress.openNow > 0 ? (
            <>
              <PulseDot color="success" />
              <Badge label={`${progress.openNow} open now`} tone="success" />
            </>
          ) : null}
          <AppText variant="caption" color="textMuted">
            {line}
          </AppText>
        </View>
        {progress.done > 0 ? (
          <View style={styles.bar}>
            <ProgressBar
              value={progress.total > 0 ? progress.done / progress.total : 0}
              height={6}
              accessibilityLabel={line}
            />
          </View>
        ) : null}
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
  text: { flex: 1, gap: 2 },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  bar: { marginTop: spacing.sm },
});
