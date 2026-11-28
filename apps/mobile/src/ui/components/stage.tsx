import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { keyframes, motion, useMotion } from '../motion';
import { gradients, useTheme } from '../theme';

export interface StageProps {
  children: ReactNode;
  /** Holds the lights still: for a screen that is not the one in front. */
  paused?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * The dark, lit area a page opens on: the website's top section, the sign-in panel, the Home
 * greeting, a test result. Three soft lights wander behind the content, the way a keyboard's
 * backlight spills onto a desk. They are three views moved by transform only; they stand still
 * when the person has asked for less motion, and while `paused`.
 */
export function Stage({ children, paused = false, style }: StageProps) {
  const { colors } = useTheme();
  const { reduced } = useMotion();
  const drift = (name: typeof keyframes.driftA, ms: number) =>
    reduced
      ? null
      : ({
          animationName: name,
          animationDuration: ms,
          animationTimingFunction: motion.inOut,
          animationIterationCount: 'infinite',
          animationPlayState: paused ? 'paused' : 'running',
        } as const);

  return (
    <View
      style={[
        styles.stage,
        { backgroundColor: colors.hero, backgroundImage: gradients.stage },
        style,
      ]}>
      <View style={[StyleSheet.absoluteFill, styles.lights]} pointerEvents="none">
        <Animated.View
          style={[
            styles.light,
            styles.lightA,
            { backgroundImage: gradients.glowCobalt },
            drift(keyframes.driftA, 19000),
          ]}
        />
        <Animated.View
          style={[
            styles.light,
            styles.lightB,
            { backgroundImage: gradients.glowViolet },
            drift(keyframes.driftB, 24000),
          ]}
        />
        <Animated.View
          style={[
            styles.light,
            styles.lightC,
            { backgroundImage: gradients.glowMarigold },
            drift(keyframes.driftA, 29000),
          ]}
        />
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { overflow: 'hidden' },
  lights: { overflow: 'hidden' },
  light: { position: 'absolute', width: 620, height: 620, borderRadius: 310 },
  lightA: { top: -260, left: -180 },
  lightB: { top: -120, right: -260 },
  lightC: { bottom: -420, left: '30%' },
});
