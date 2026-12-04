import {
  activeDayCount,
  activityLevel,
  formatDate,
  formatIndianMobile,
  formatWatchTime,
  secondsWatchedIn,
  type DailyActivity,
} from '@mcc/shared';
import {
  Linking,
  Pressable,
  StyleSheet,
  View,
  type PressableStateCallbackType,
} from 'react-native';

import { AppText, Avatar, Badge, IconButton, spacing, useLayout, useTheme } from '@/ui';

import type { Student } from '../api';
import { ActivityStrip } from './activity-strip';

type RowState = PressableStateCallbackType & { hovered?: boolean };

/** "Active 5 of 14 days · 1 hr 20 min watched · 4 videos watched · 1 test". */
function describeRecent(
  s: Student,
  activity: ReadonlyMap<string, DailyActivity> | undefined,
  days: readonly string[],
): string {
  const active = activeDayCount(activity, days);
  const seconds = secondsWatchedIn(activity, days);
  const videos = s.videos_watched ?? 0;
  const tests = s.tests_taken ?? 0;
  return [
    `Active ${active} of ${days.length} days`,
    seconds > 0 ? `${formatWatchTime(seconds)} watched` : null,
    `${videos} video${videos === 1 ? '' : 's'} watched`,
    tests ? `${tests} test${tests === 1 ? '' : 's'}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * One student in the list: who they are, their last days as squares, and a Call key. With
 * `showEmail` the line under the name gives the Google account they sign in with, in place of
 * their village and the day they joined: for the list that follows Google Play's testers.
 */
export function StudentRow({
  student: s,
  activity,
  days,
  showEmail = false,
  onPress,
}: {
  student: Student;
  activity: ReadonlyMap<string, DailyActivity> | undefined;
  /** The days to draw, oldest first (14 at the most); the last one is today. */
  days: readonly string[];
  showEmail?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const { isWide } = useLayout();
  const name = s.full_name || s.email || 'Unnamed';
  const today = days[days.length - 1];
  const level = today ? activityLevel(activity?.get(today)) : 'none';
  const meta = (
    showEmail
      ? [s.phone ? formatIndianMobile(s.phone) : null, s.full_name ? s.email : null]
      : [
          s.phone ? formatIndianMobile(s.phone) : null,
          s.city,
          s.created_at ? `joined ${formatDate(s.created_at)}` : null,
        ]
  )
    .filter(Boolean)
    .join(' · ');
  const strip = <ActivityStrip days={days} activity={activity} size={isWide ? 14 : 12} />;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${describeRecent(s, activity, days)}`}
      accessibilityHint="Opens the student’s day-by-day page"
      onPress={onPress}
      android_ripple={{ color: colors.surfaceMuted }}
      style={(state: RowState) => [
        styles.row,
        (state.pressed || state.hovered) && { backgroundColor: colors.surfaceMuted },
      ]}>
      <Avatar name={name} />
      <View style={styles.text}>
        <View style={styles.nameLine}>
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.shrink}>
            {name}
          </AppText>
          {level === 'studied' ? (
            <Badge label="Studied today" tone="success" />
          ) : level === 'opened' ? (
            <Badge label="Opened today" tone="accent" />
          ) : null}
        </View>
        {meta ? (
          <AppText variant="caption" color="textMuted" numberOfLines={1}>
            {meta}
          </AppText>
        ) : null}
        <AppText variant="caption" color="textMuted">
          {describeRecent(s, activity, days)}
        </AppText>
        {isWide ? null : strip}
      </View>
      {isWide ? <View style={styles.side}>{strip}</View> : null}
      {s.phone ? (
        <IconButton
          icon="phone"
          label={`Call ${name}`}
          color="primary"
          onPress={() => void Linking.openURL(`tel:+91${s.phone}`)}
        />
      ) : null}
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
  text: { flex: 1, minWidth: 0, gap: 3 },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  shrink: { flexShrink: 1 },
  side: { paddingHorizontal: spacing.sm },
});
