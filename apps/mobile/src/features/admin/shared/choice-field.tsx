import { StyleSheet, View } from 'react-native';

import { AppText, Button, Icon, radius, spacing, useTheme, type IconName } from '@/ui';

/**
 * A form field whose value is picked from a list ("Course (optional)", "Series (optional)"):
 * what is chosen, a Change or Choose button, and Remove once something is chosen.
 */
export function ChoiceField({
  label,
  icon,
  chosen,
  placeholder,
  chooseLabel,
  hint,
  onChoose,
  onClear,
}: {
  label: string;
  icon: IconName;
  /** The chosen item's name; undefined when nothing is chosen. */
  chosen: string | undefined;
  placeholder: string;
  chooseLabel: string;
  hint?: string;
  onChoose: () => void;
  onClear: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      <AppText variant="label">{label}</AppText>
      <View style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Icon name={icon} size={20} color="textMuted" />
        <AppText style={styles.grow} color={chosen ? 'text' : 'textFaint'} numberOfLines={1}>
          {chosen ?? placeholder}
        </AppText>
      </View>
      <View style={styles.actions}>
        <Button
          label={chosen ? 'Change' : chooseLabel}
          variant="secondary"
          compact
          onPress={onChoose}
        />
        {chosen ? <Button label="Remove" variant="ghost" compact onPress={onClear} /> : null}
      </View>
      {hint ? (
        <AppText variant="caption" color="textMuted">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs + 2 },
  grow: { flex: 1 },
  box: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
