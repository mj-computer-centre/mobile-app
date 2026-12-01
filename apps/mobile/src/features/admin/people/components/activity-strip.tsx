import { activeDayCount, activityLevel, type ActivityLevel, type DailyActivity } from '@mcc/shared';
import { StyleSheet, View } from 'react-native';

import { AppText, spacing, useTheme, type ColorName } from '@/ui';

/** Green: studied (a video, notes or a test). Marigold: only opened the app. Grey: not seen. */
export const LEVEL_COLORS: Record<ActivityLevel, ColorName> = {
  studied: 'success',
  opened: 'accent',
  none: 'surfaceMuted',
};

/**
 * One square per day, oldest on the left and today on the right (outlined): how a student's
 * days went, at a glance.
 */
export function ActivityStrip({
  days,
  activity,
  size = 12,
  wrap = false,
}: {
  days: readonly string[];
  activity: ReadonlyMap<string, DailyActivity> | undefined;
  size?: number;
  /** Lets the squares run onto a second line when the space is narrow (30 days on a phone). */
  wrap?: boolean;
}) {
  const { colors } = useTheme();
  const active = activeDayCount(activity, days);
  return (
    <View
      accessible
      accessibilityLabel={`Active on ${active} of the last ${days.length} days`}
      style={[styles.row, wrap && styles.wrap, { gap: Math.max(2, Math.round(size / 4)) }]}>
      {days.map((day, index) => {
        const level = activityLevel(activity?.get(day));
        return (
          <View
            key={day}
            style={[
              {
                width: size,
                height: size,
                borderRadius: Math.max(2, Math.round(size / 4)),
                backgroundColor: colors[LEVEL_COLORS[level]],
              },
              index === days.length - 1 && { borderWidth: 1.5, borderColor: colors.text },
            ]}
          />
        );
      })}
    </View>
  );
}

/** What the colours mean, for under a strip or the chart. */
export function ActivityLegend() {
  const { colors } = useTheme();
  const items: { level: ActivityLevel; label: string }[] = [
    { level: 'studied', label: 'Studied' },
    { level: 'opened', label: 'Only opened the app' },
    { level: 'none', label: 'Not seen' },
  ];
  return (
    <View style={styles.legend}>
      {items.map((item) => (
        <View key={item.level} style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: colors[LEVEL_COLORS[item.level]] }]} />
          <AppText variant="caption" color="textMuted">
            {item.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexWrap: 'wrap' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  swatch: { width: 10, height: 10, borderRadius: 3 },
});
