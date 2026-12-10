import { liveLine, type LiveLesson } from '@mcc/shared';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, Icon, radius, spacing, Thumbnail, useTheme } from '@/ui';

import { LiveBadge } from './live-badge';

/**
 * A class that is on now, the way a video site shows one: its picture with the red LIVE mark,
 * what it is, and one button to watch. A slip of glass on the stage, the first thing on Home
 * while the class runs. It is drawn for a dark stage, so it sits inside one.
 *
 * The picture and the button each open the class; the card around them is not a button (a
 * button inside a button is not valid on the web, and reads badly to a screen reader).
 */
export function LiveClassCard({ live, onOpen }: { live: LiveLesson; onOpen: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.heroRaised, borderColor: colors.live }]}>
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel={`Live now: ${live.title}`}
        accessibilityHint="Opens the live class"
        onPress={onOpen}
        style={({ pressed }) => [styles.picture, pressed && styles.pressed]}>
        <Thumbnail uri={live.thumbnailUrl} fallbackIcon="access-point" />
        <View style={styles.mark}>
          <LiveBadge />
        </View>
      </Pressable>
      <View style={styles.text}>
        <AppText variant="caption" color="onHeroMuted" numberOfLines={1}>
          {`Live class · ${live.courseTitle}`}
        </AppText>
        <AppText variant="subheading" color="onHero" numberOfLines={2} accessibilityRole="header">
          {live.title}
        </AppText>
        <Button
          label="Watch live"
          icon="play"
          variant="secondary"
          compact
          onPress={onOpen}
          style={styles.button}
        />
      </View>
    </View>
  );
}

/**
 * A class still to start: a single line on the stage with when it starts. Pressing it opens the
 * class's page, where YouTube shows its own countdown until the teacher begins.
 */
export function LiveSoonRow({
  live,
  now,
  onOpen,
}: {
  live: LiveLesson;
  now: number;
  onOpen: () => void;
}) {
  const { colors } = useTheme();
  const when = liveLine(live, now);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Live class: ${live.title}. ${when}`}
      accessibilityHint="Opens the class"
      onPress={onOpen}
      style={({ pressed }) => [
        styles.soon,
        { backgroundColor: colors.heroRaised, borderColor: colors.heroEdge },
        pressed && styles.pressed,
      ]}>
      <View style={[styles.soonMark, { backgroundColor: colors.onHeroSubtle }]}>
        <Icon name="access-point" size={20} color="onHero" />
      </View>
      <View style={styles.soonText}>
        <AppText variant="bodyStrong" color="onHero" numberOfLines={1}>
          {live.title}
        </AppText>
        <AppText variant="caption" color="onHeroMuted" numberOfLines={1}>
          {`Live class · ${when}`}
        </AppText>
      </View>
      <Icon name="chevron-right" color="onHeroMuted" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  pressed: { opacity: 0.85 },
  picture: { width: 132, borderRadius: radius.md, overflow: 'hidden' },
  mark: { position: 'absolute', left: spacing.xs, top: spacing.xs },
  text: { flex: 1, minWidth: 0, gap: spacing.xs },
  button: { alignSelf: 'flex-start', marginTop: spacing.xs },
  soon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  soonMark: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soonText: { flex: 1, minWidth: 0, gap: 2 },
});
