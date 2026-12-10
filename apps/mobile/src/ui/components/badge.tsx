import { StyleSheet, View } from 'react-native';

import { radius, spacing, useTheme, type Tint } from '../theme';
import { AppText } from './app-text';
import { Icon, type IconName } from './icon';
import { toneColors, type Tone } from './icon-chip';

/**
 * A short status word: "Live", "Draft", "Late". With a `tint` (the colour the centre gave a
 * course or a unit) it is filled with that colour and its word is white.
 */
export function Badge({
  label,
  tone = 'neutral',
  icon,
  tint,
}: {
  label: string;
  tone?: Tone;
  icon?: IconName;
  tint?: Tint | null | undefined;
}) {
  const { colors } = useTheme();
  const { bg, fg } = toneColors[tone];
  const ink = tint ? colors.onHero : undefined;
  return (
    <View style={[styles.badge, { backgroundColor: tint ? tint.face : colors[bg] }]}>
      {icon ? <Icon name={icon} size={13} color={fg} ink={ink} /> : null}
      <AppText
        variant="tag"
        color={fg}
        numberOfLines={1}
        style={[styles.text, ink ? { color: ink } : null]}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.sm,
  },
  text: { includeFontPadding: false },
});
