import { StyleSheet, View } from 'react-native';

import { radius, useTheme, type ColorName } from '../theme';
import { AppText } from './app-text';
import { Icon } from './icon';

type Medal = 'gold' | 'silver' | 'bronze';

const MEDALS: Record<Medal, { color: ColorName; soft: ColorName; word: string }> = {
  gold: { color: 'medalGold', soft: 'medalGoldSoft', word: 'gold' },
  silver: { color: 'medalSilver', soft: 'medalSilverSoft', word: 'silver' },
  bronze: { color: 'medalBronze', soft: 'medalBronzeSoft', word: 'bronze' },
};

/**
 * A place in a ranking: a gold, silver or bronze medal for the first three, a plain number
 * after them. The medal carries its number too, so a shared place reads the same either way.
 */
export function PlaceMedal({ place, size = 40 }: { place: number; size?: number }) {
  const { colors } = useTheme();
  const medal: Medal | null =
    place === 1 ? 'gold' : place === 2 ? 'silver' : place === 3 ? 'bronze' : null;
  const disc = { width: size, height: size, borderRadius: size / 2 };

  if (!medal) {
    return (
      <View
        accessibilityLabel={`Place ${place}`}
        style={[styles.disc, disc, { backgroundColor: colors.surfaceMuted }]}>
        <AppText variant="label" color="textMuted">
          {place}
        </AppText>
      </View>
    );
  }
  const { color, soft, word } = MEDALS[medal];
  return (
    <View
      accessibilityLabel={`Place ${place}, ${word} medal`}
      style={[styles.disc, disc, { backgroundColor: colors[soft] }]}>
      <Icon name="medal" size={Math.round(size * 0.6)} color={color} />
      <View style={[styles.number, { backgroundColor: colors[color] }]}>
        <AppText variant="tag" color="surface">
          {place}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  disc: { alignItems: 'center', justifyContent: 'center' },
  // The number sits on the medal's corner, like a ribbon tag.
  number: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
