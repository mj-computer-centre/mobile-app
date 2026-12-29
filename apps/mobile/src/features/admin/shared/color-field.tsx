import {
  CONTENT_COLOR_NAMES,
  CONTENT_COLORS,
  toContentColor,
  type ContentColor,
} from '@mcc/shared';
import { StyleSheet, View } from 'react-native';

import { AppText, Icon, Key, keyDepth, radius, spacing, tints, useTheme } from '@/ui';

const SIZE = 44;

/**
 * The background colour of a course, unit, lesson or chapter, or the colour of its title:
 * "None", then the colours on the centre's list. For a background each key is filled with its
 * colour; for a title (`kind="text"`) each key carries the letters "Aa" in it, as a title would
 * read in the theme in use. The chosen key stays down and carries a tick, and its name is
 * written beside the label, so the choice does not rest on colour alone.
 *
 * `value` is the name as it is stored. A name this version of the app cannot show (one added
 * by a newer version) selects no key and is left as it is unless another is chosen.
 */
export function ColorField({
  kind = 'background',
  label = kind === 'text' ? 'Title colour' : 'Background colour',
  value,
  onChange,
  hint,
}: {
  kind?: 'background' | 'text';
  label?: string;
  value: string | null;
  onChange: (color: ContentColor | null) => void;
  hint?: string;
}) {
  const { colors, dark } = useTheme();
  const known = toContentColor(value);
  const fromNewerApp = value !== null && known === null;
  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <AppText variant="label">{label}</AppText>
        <AppText variant="caption" color="textMuted">
          {known ? CONTENT_COLOR_NAMES[known] : fromNewerApp ? 'A newer colour' : 'None'}
        </AppText>
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.keys}>
        <Key
          tone="neutral"
          depth={keyDepth.sm}
          cornerRadius={radius.md}
          latched={value === null}
          onPress={() => onChange(null)}
          accessibilityRole="radio"
          accessibilityLabel="No colour"
          accessibilityState={{ checked: value === null }}
          style={styles.key}
          faceStyle={styles.face}>
          {kind === 'text' && value !== null ? (
            <AppText variant="subheading">Aa</AppText>
          ) : (
            <Icon
              name={value === null ? 'check' : 'water-off-outline'}
              size={20}
              color={value === null ? 'primary' : 'textMuted'}
            />
          )}
        </Key>
        {CONTENT_COLORS.map((color) => {
          const chosen = known === color;
          if (kind === 'text') {
            // The title's colour on the plain page: the tint's ink for this theme.
            const ink = (dark ? tints[color].dark : tints[color].light).ink;
            return (
              <Key
                key={color}
                tone="neutral"
                depth={keyDepth.sm}
                cornerRadius={radius.md}
                latched={chosen}
                onPress={() => onChange(color)}
                accessibilityRole="radio"
                accessibilityLabel={CONTENT_COLOR_NAMES[color]}
                accessibilityState={{ checked: chosen }}
                style={styles.key}
                faceStyle={[styles.face, chosen ? { borderWidth: 2, borderColor: ink } : null]}>
                {chosen ? (
                  <Icon name="check-bold" size={20} ink={ink} />
                ) : (
                  <AppText variant="subheading" style={{ color: ink }}>
                    Aa
                  </AppText>
                )}
              </Key>
            );
          }
          return (
            <Key
              key={color}
              tint={{ face: tints[color].face, edge: tints[color].edge }}
              depth={keyDepth.sm}
              cornerRadius={radius.md}
              latched={chosen}
              onPress={() => onChange(color)}
              accessibilityRole="radio"
              accessibilityLabel={CONTENT_COLOR_NAMES[color]}
              accessibilityState={{ checked: chosen }}
              style={styles.key}
              faceStyle={styles.face}>
              {chosen ? <Icon name="check-bold" size={20} ink={colors.onHero} /> : null}
            </Key>
          );
        })}
      </View>
      {fromNewerApp ? (
        <AppText variant="caption" color="textMuted">
          This colour was chosen with a newer version of the app, which this one cannot show. It
          stays as it is unless you choose another here.
        </AppText>
      ) : hint ? (
        <AppText variant="caption" color="textMuted">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  labelRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  keys: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  key: { width: SIZE },
  face: { height: SIZE - keyDepth.sm },
});
