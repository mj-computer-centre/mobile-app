import { MAX_ZOOM, MIN_ZOOM, zoomIn, zoomLabel, zoomOut } from '@mcc/shared';
import { StyleSheet, View } from 'react-native';

import { AppText, IconButton, spacing, useTheme } from '@/ui';

/** How wide the strip of keys is when it stands beside a full-screen video. */
export const CONTROL_STRIP_WIDTH = 56;

/**
 * The player's own keys: zoom out, how far it is zoomed, zoom in, and full screen. A bar under
 * the video on a page; a strip down the right-hand side when the video fills the screen, where
 * a phone's screen is wider than the video and the strip covers none of it. Dark in both
 * themes, like the video above it.
 */
export function PlayerControls({
  zoom,
  onZoom,
  fullscreen,
  onFullscreen,
}: {
  zoom: number;
  onZoom: (zoom: number) => void;
  /** Whether the video fills the screen; undefined where it cannot (the website). */
  fullscreen?: boolean | undefined;
  onFullscreen?: ((fullscreen: boolean) => void) | undefined;
}) {
  const { colors } = useTheme();
  const zoomed = zoom > MIN_ZOOM;
  const keys = (
    <>
      <IconButton
        icon="magnify-minus-outline"
        label="Zoom out"
        color="onHero"
        disabled={!zoomed}
        onPress={() => onZoom(zoomOut(zoom))}
      />
      <AppText
        variant="label"
        color={zoomed ? 'onHero' : 'onHeroMuted'}
        accessibilityLabel={zoomed ? `Zoomed ${zoomLabel(zoom)}` : 'Not zoomed'}
        style={styles.amount}>
        {zoomLabel(zoom)}
      </AppText>
      <IconButton
        icon="magnify-plus-outline"
        label="Zoom in"
        color="onHero"
        disabled={zoom >= MAX_ZOOM}
        onPress={() => onZoom(zoomIn(zoom))}
      />
    </>
  );
  const screenKey = onFullscreen ? (
    <IconButton
      icon={fullscreen ? 'fullscreen-exit' : 'fullscreen'}
      label={fullscreen ? 'Leave full screen' : 'Full screen'}
      color="onHero"
      onPress={() => onFullscreen(!fullscreen)}
    />
  ) : null;

  if (fullscreen) {
    return (
      <View style={[styles.strip, { backgroundColor: colors.hero }]}>
        {screenKey}
        <View style={styles.stripZoom}>{keys}</View>
      </View>
    );
  }
  return (
    <View style={[styles.bar, { backgroundColor: colors.hero }]}>
      <View style={styles.barZoom}>{keys}</View>
      <AppText variant="caption" color="onHeroMuted" numberOfLines={1} style={styles.hint}>
        {zoomed ? 'Drag the picture to move it. Tap it to pause.' : 'Zoom'}
      </AppText>
      {screenKey}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    minHeight: 44,
  },
  barZoom: { flexDirection: 'row', alignItems: 'center' },
  hint: { flex: 1 },
  amount: { minWidth: 36, textAlign: 'center' },
  strip: {
    width: CONTROL_STRIP_WIDTH,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  // Zoom in above zoom out, the way a map's keys stand.
  stripZoom: { flexDirection: 'column-reverse', alignItems: 'center', gap: spacing.xs },
});
