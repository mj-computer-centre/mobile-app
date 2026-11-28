import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { motion, useMotion } from '../motion';
import { gradients, radius, useTheme, type ColorName } from '../theme';

/** How far along something is, from 0 to 1. The bar fills to its value when it arrives. */
export function ProgressBar({
  value,
  color = 'primary',
  track = 'surfaceMuted',
  height = 8,
  accessibilityLabel,
}: {
  value: number;
  color?: ColorName;
  track?: ColorName;
  height?: number;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const { reduced } = useMotion();
  const fraction = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  // Empty for the first frame, so the fill is seen travelling to its value.
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setArrived(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const lit =
    color === 'primary' ? gradients.primary : color === 'accent' ? gradients.accent : null;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }}
      style={[styles.track, { height, backgroundColor: colors[track] }]}>
      <Animated.View
        style={[
          styles.fill,
          {
            width: `${(arrived || reduced ? fraction : 0) * 100}%`,
            backgroundColor: colors[color],
          },
          lit ? { backgroundImage: lit } : null,
          reduced
            ? null
            : {
                transitionProperty: 'width',
                transitionDuration: 900,
                transitionTimingFunction: motion.out,
              },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
});
