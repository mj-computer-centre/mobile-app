import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { keyframes, motion, useMotion } from '../motion';
import { useTheme, type ColorName } from '../theme';

/** A small light for something happening now: a test that is open, an answer being saved. */
export function PulseDot({ color = 'success', size = 8 }: { color?: ColorName; size?: number }) {
  const { colors } = useTheme();
  const { reduced } = useMotion();
  const dot = { width: size, height: size, borderRadius: size / 2, backgroundColor: colors[color] };
  return (
    <View style={[styles.holder, { width: size, height: size }]}>
      {reduced ? null : (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            dot,
            {
              animationName: keyframes.breathe,
              animationDuration: 1800,
              animationTimingFunction: motion.inOut,
              animationIterationCount: 'infinite',
            },
          ]}
        />
      )}
      <View style={dot} />
    </View>
  );
}

const styles = StyleSheet.create({
  holder: { alignItems: 'center', justifyContent: 'center' },
});
