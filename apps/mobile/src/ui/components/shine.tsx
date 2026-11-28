import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { keyframes, useMotion } from '../motion';

export interface ShineProps {
  /** Milliseconds from one pass to the next. Most of that is rest. */
  every?: number;
  /** Milliseconds before the first pass, so several on a page do not move together. */
  delay?: number;
  /** Corner radius of the surface it crosses, so the light is clipped to it. */
  cornerRadius?: number;
  /** Fainter, for large surfaces where a bright band would shout: a course's cover. */
  soft?: boolean;
}

/**
 * A band of light that crosses the surface it is placed in, rests, and crosses again: the way
 * a key catches the light. Put it inside a view; it fills that view and cannot be touched. It
 * is not drawn at all when the person has asked for less motion.
 */
export function Shine({ every = 5200, delay = 1200, cornerRadius = 0, soft = false }: ShineProps) {
  const { reduced } = useMotion();
  if (reduced) return null;
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.clip, { borderRadius: cornerRadius }]}
      pointerEvents="none">
      <Animated.View
        style={[
          styles.band,
          soft ? styles.soft : null,
          {
            animationName: keyframes.sheen,
            animationDuration: every,
            animationDelay: delay,
            animationTimingFunction: 'ease-in-out',
            animationIterationCount: 'infinite',
            animationFillMode: 'backwards',
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  // Light itself, not a theme colour: white, clear at both edges. A third as wide as the
  // surface, which is what the keyframes' distances assume.
  band: {
    position: 'absolute',
    top: -8,
    bottom: -8,
    left: 0,
    width: '32%',
    backgroundImage:
      'linear-gradient(90deg, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.5) 50%, rgba(255, 255, 255, 0) 100%)',
  },
  soft: { opacity: 0.5 },
});
