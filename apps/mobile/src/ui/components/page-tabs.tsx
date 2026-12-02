import { Pressable, StyleSheet, View, type PressableStateCallbackType } from 'react-native';

import { radius, spacing, useTheme } from '../theme';
import { AppText } from './app-text';
import { Icon, type IconName } from './icon';

export interface PageTab<Value extends string> {
  value: Value;
  label: string;
  icon: IconName;
  /** Shown beside the label; left out while it is unknown (loading). */
  count?: number | undefined;
}

type TabState = PressableStateCallbackType & { hovered?: boolean };

/**
 * The two or three halves of one page ("Tests" and "Series"), at the top of it. Bigger than a
 * SegmentedControl, which switches views inside one list, so the two never look alike on the
 * same screen.
 */
export function PageTabs<Value extends string>({
  tabs,
  value,
  onChange,
  accessibilityLabel,
}: {
  tabs: readonly PageTab<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[styles.row, { borderColor: colors.border }]}>
      {tabs.map((tab) => {
        const selected = tab.value === value;
        return (
          <Pressable
            key={tab.value}
            accessibilityRole="tab"
            accessibilityLabel={tab.count === undefined ? tab.label : `${tab.label}, ${tab.count}`}
            accessibilityState={{ selected }}
            onPress={() => onChange(tab.value)}
            style={(state: TabState) => [
              styles.tab,
              selected
                ? { backgroundColor: colors.primarySoft }
                : (state.pressed || state.hovered) && { backgroundColor: colors.surfaceMuted },
            ]}>
            <Icon name={tab.icon} size={22} color={selected ? 'primary' : 'textMuted'} />
            <AppText variant="subheading" color={selected ? 'primary' : 'textMuted'}>
              {tab.label}
            </AppText>
            {tab.count !== undefined ? (
              <View
                style={[
                  styles.count,
                  { backgroundColor: selected ? colors.primary : colors.surfaceMuted },
                ]}>
                <AppText variant="tag" color={selected ? 'onPrimary' : 'textMuted'}>
                  {tab.count}
                </AppText>
              </View>
            ) : null}
            {selected ? (
              <View style={[styles.underline, { backgroundColor: colors.primary }]} />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  tab: {
    flex: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
  },
  count: {
    minWidth: 24,
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 2,
    borderRadius: radius.pill,
    alignItems: 'center',
  },
  underline: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    bottom: 0,
    height: 3,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
});
