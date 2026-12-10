import { StyleSheet, View } from 'react-native';

import { keyDepth, radius, spacing } from '../theme';
import { AppText } from './app-text';
import { Icon, type IconName } from './icon';
import { Key } from './key';

export interface ChoiceKey<Value extends string> {
  value: Value;
  label: string;
  icon?: IconName;
}

/**
 * One choice among a few, as a row of keys that wraps: for choices whose words are too long to
 * share one line on a phone (a segmented control would cut them short). The chosen key stays
 * down and is filled.
 */
export function ChoiceKeys<Value extends string>({
  label,
  options,
  value,
  onChange,
  hint,
}: {
  label: string;
  options: readonly ChoiceKey<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  hint?: string | undefined;
}) {
  return (
    <View style={styles.field}>
      <AppText variant="label">{label}</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.keys}>
        {options.map((option) => {
          const chosen = option.value === value;
          const ink = chosen ? 'onPrimaryFace' : 'text';
          return (
            <Key
              key={option.value}
              tone={chosen ? 'primary' : 'neutral'}
              depth={keyDepth.sm}
              cornerRadius={radius.md}
              latched={chosen}
              onPress={() => onChange(option.value)}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ checked: chosen }}
              faceStyle={styles.face}>
              {option.icon ? <Icon name={option.icon} size={18} color={ink} /> : null}
              <AppText variant="label" color={ink}>
                {option.label}
              </AppText>
            </Key>
          );
        })}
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
  field: { gap: spacing.sm },
  keys: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  face: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
    minHeight: 40,
    paddingHorizontal: spacing.md,
  },
});
