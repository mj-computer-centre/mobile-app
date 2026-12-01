import { formatDay } from '@mcc/shared';
import { StyleSheet, View } from 'react-native';

import { AppText, spacing, useTheme } from '@/ui';

import { LEVEL_COLORS } from './activity-strip';

const BAR_HEIGHT = 96;

/**
 * Students seen on each day: the green part studied, the marigold part only opened the app. The
 * number over each bar is everyone seen that day.
 */
export function DailyChart({
  counts,
}: {
  counts: readonly { day: string; active: number; studied: number }[];
}) {
  const { colors } = useTheme();
  const most = Math.max(1, ...counts.map((count) => count.active));
  const first = counts[0]?.day;
  const last = counts[counts.length - 1]?.day;
  return (
    <View style={styles.wrap}>
      <View
        style={styles.chart}
        accessible
        accessibilityLabel={counts
          .map((count) => `${formatDay(count.day)}: ${count.active} seen, ${count.studied} studied`)
          .join('. ')}>
        {counts.map((count, index) => {
          const studied = Math.round((count.studied / most) * BAR_HEIGHT);
          const opened = Math.round(((count.active - count.studied) / most) * BAR_HEIGHT);
          const today = index === counts.length - 1;
          const date = Number(count.day.slice(8, 10));
          return (
            <View key={count.day} style={styles.column}>
              <AppText variant="tag" color={count.active > 0 ? 'text' : 'textFaint'}>
                {String(count.active)}
              </AppText>
              <View style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
                <View
                  style={{
                    height: opened,
                    backgroundColor: colors[LEVEL_COLORS.opened],
                  }}
                />
                <View
                  style={{
                    height: studied,
                    backgroundColor: colors[LEVEL_COLORS.studied],
                  }}
                />
              </View>
              {/* Today is the last bar, its date in blue (columns are too narrow for a word). */}
              <AppText variant="tag" color={today ? 'primary' : 'textMuted'}>
                {String(date)}
              </AppText>
            </View>
          );
        })}
      </View>
      {first && last ? (
        <AppText variant="caption" color="textMuted">
          {`${formatDay(first)} to today (${formatDay(last)})`}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs },
  column: { flex: 1, minWidth: 0, alignItems: 'center', gap: spacing.xs },
  track: {
    width: '100%',
    maxWidth: 28,
    height: BAR_HEIGHT,
    borderRadius: 6,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
});
