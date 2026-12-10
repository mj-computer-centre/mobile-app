import { StyleSheet, View } from 'react-native';

import { AppText, PulseDot, radius, spacing, useTheme } from '@/ui';

/**
 * The red "LIVE" mark of a class that is on now, with a small light that breathes. The same red
 * on the stage, on a picture and on a row, so it is read at a glance wherever it stands.
 */
export function LiveBadge({ label = 'LIVE' }: { label?: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.badge, { backgroundColor: colors.live }]}>
      <PulseDot color="onLive" size={6} />
      <AppText variant="tag" color="onLive" style={styles.text}>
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
