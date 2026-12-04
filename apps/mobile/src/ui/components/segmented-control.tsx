import { Pressable, StyleSheet, View } from 'react-native';

import { radius, shadows, spacing, useTheme } from '../theme';
import { AppText } from './app-text';

export interface Segment<Value extends string> {
  value: Value;
  label: string;
  /** A short figure that goes with the label, such as how many the view holds ("All", "88"). */
  detail?: string;
}

export interface SegmentedControlProps<Value extends string> {
  segments: readonly Segment<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  accessibilityLabel?: string;
  /**
   * Puts each segment's detail under its label instead of beside it: for five segments on a
   * phone, where "Today 40" would not fit in one line.
   */
  stacked?: boolean;
}

/**
 * Two to five views of the same list, switched in place ("Units" / "Videos and PDFs"), or a
 * choice among a few on a form. A segment can carry a count.
 */
export function SegmentedControl<Value extends string>({
  segments,
  value,
  onChange,
  accessibilityLabel,
  stacked = false,
}: SegmentedControlProps<Value>) {
  const { colors, dark } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
      {segments.map((segment) => {
        const selected = segment.value === value;
        const whole =
          segment.detail === undefined ? segment.label : `${segment.label} ${segment.detail}`;
        const below = stacked && segment.detail !== undefined;
        return (
          <Pressable
            key={segment.value}
            accessibilityRole="tab"
            accessibilityLabel={whole}
            accessibilityState={{ selected }}
            onPress={() => onChange(segment.value)}
            style={[
              styles.segment,
              below && styles.segmentStacked,
              selected && { backgroundColor: colors.surface },
              selected && !dark && shadows.card,
            ]}>
            <AppText
              variant="label"
              color={selected ? 'text' : 'textMuted'}
              numberOfLines={1}
              style={styles.label}>
              {below ? segment.label : whole}
            </AppText>
            {below ? (
              <AppText
                variant="tag"
                color={selected ? 'textMuted' : 'textFaint'}
                numberOfLines={1}
                style={styles.label}>
                {segment.detail}
              </AppText>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', padding: 3, borderRadius: radius.md, gap: 3 },
  segment: {
    flex: 1,
    minHeight: 38,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md - 3,
  },
  // Two lines: a little taller, and less room given away at the sides.
  segmentStacked: { minHeight: 50, paddingHorizontal: spacing.xs, paddingVertical: spacing.xs },
  label: { includeFontPadding: false },
});
