import brandMark from '@/assets/images/brand-mark.png';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { spacing } from '../theme';
import { AppText } from './app-text';

export const CENTRE_NAME = 'Mishra Ji Computer Centre';
export const CENTRE_PLACE = 'Makhdumpur, Jehanabad';

// The same mark as the app icon, drawn 288 wide (4x the largest use) so it stays sharp.
/** Height over width: the graduation cap rises above the key. */
const MARK_RATIO = 392 / 288;

/**
 * The centre's mark: the marigold MJCC key wearing a graduation cap, with a computer screen on it.
 * `size` is the key's width; the cap makes the mark a little taller than wide.
 */
export function BrandMark({ size = 40 }: { size?: number }) {
  return (
    <Image
      source={brandMark}
      style={{ width: size, height: Math.round(size * MARK_RATIO) }}
      contentFit="contain"
      accessibilityLabel={CENTRE_NAME}
      accessible
    />
  );
}

/** The mark with the centre's name beside it. `onHero` for use on the dark brand colour. */
export function BrandLockup({
  size = 40,
  onHero = false,
  showPlace = true,
}: {
  size?: number;
  onHero?: boolean;
  showPlace?: boolean;
}) {
  return (
    <View style={styles.row} accessible accessibilityLabel={CENTRE_NAME}>
      <BrandMark size={size} />
      <View style={styles.text}>
        {/* Two lines where the name does not fit on one: a sidebar, a phone's top bar. */}
        <AppText variant="subheading" color={onHero ? 'onHero' : 'text'} numberOfLines={2}>
          {CENTRE_NAME}
        </AppText>
        {showPlace ? (
          <AppText variant="caption" color={onHero ? 'onHeroMuted' : 'textMuted'} numberOfLines={1}>
            {CENTRE_PLACE}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flexShrink: 1, minWidth: 0 },
});
