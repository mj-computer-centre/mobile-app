import { useState, type ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type AccessibilityRole,
  type AccessibilityState,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated from 'react-native-reanimated';

import { keyframes, motion, useMotion } from '../motion';
import { glows, gradients, keyDepth, radius, shadows, useTheme, type ColorName } from '../theme';
import { webStyle } from '../web-style';

export type KeyTone = 'accent' | 'primary' | 'neutral' | 'hero' | 'success' | 'danger';

interface ToneColors {
  face: ColorName;
  edge: ColorName;
  /** Colour for text and icons on the face. */
  ink: ColorName;
  /** A hairline around the face, for keys whose face matches the page. */
  outlined?: boolean;
  /** Lit from behind: a gradient on the face and light under the key. */
  lit?: keyof typeof glows;
}

export const keyTones: Record<KeyTone, ToneColors> = {
  accent: { face: 'accent', edge: 'accentEdge', ink: 'onAccent', lit: 'accent' },
  primary: { face: 'primaryFace', edge: 'primaryFaceEdge', ink: 'onPrimaryFace', lit: 'primary' },
  neutral: { face: 'key', edge: 'keyEdge', ink: 'text', outlined: true },
  hero: { face: 'heroRaised', edge: 'heroEdge', ink: 'onHero' },
  success: { face: 'success', edge: 'successEdge', ink: 'onPrimary' },
  danger: { face: 'danger', edge: 'dangerEdge', ink: 'onPrimary' },
};

export interface KeyProps {
  children: ReactNode;
  tone?: KeyTone;
  /** Colours from outside the theme, for a course's own key. Replaces the tone's face and edge. */
  tint?: { face: string; edge: string } | undefined;
  /** How far the key sits above its edge. */
  depth?: number;
  cornerRadius?: number;
  onPress?: (() => void) | undefined;
  /** Held down: a chosen answer, a selected day. */
  latched?: boolean;
  /** Rises a little under a mouse. For large keys that open something: a course, a test. */
  lifts?: boolean;
  disabled?: boolean;
  /** Extra touchable margin around a small key, so it is still easy to hit. */
  hitSlop?: number;
  /** Layout of the whole key (width, flex, margins). */
  style?: StyleProp<ViewStyle>;
  /** Layout inside the face (padding, alignment). */
  faceStyle?: StyleProp<ViewStyle>;
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel?: string | undefined;
  accessibilityHint?: string | undefined;
  accessibilityState?: AccessibilityState;
}

/** The web adds hover and keyboard focus to the pressed state React Native types declare. */
type PressState = PressableStateCallbackType & { hovered?: boolean; focused?: boolean };

/**
 * The shape everything pressable is built from: a face on a darker edge. Pressing moves the
 * face down onto the edge, and light spreads across the face from the middle. The key's outer
 * size never changes, so nothing around it shifts. Filled keys (primary, accent) are lit from
 * behind: a gradient on the face and a soft light under the key.
 */
export function Key({
  children,
  tone = 'neutral',
  tint,
  depth = keyDepth.md,
  cornerRadius = radius.md,
  onPress,
  latched = false,
  lifts = false,
  disabled = false,
  hitSlop,
  style,
  faceStyle,
  accessibilityRole = 'button',
  accessibilityLabel,
  accessibilityHint,
  accessibilityState,
}: KeyProps) {
  const { colors } = useTheme();
  const { reduced } = useMotion();
  const palette = keyTones[tone];
  const lit = tint ? undefined : palette.lit;
  // Counts presses: each one mounts a new ripple, which plays once and is gone.
  const [presses, setPresses] = useState(0);

  const shell = (down: boolean, state?: PressState): StyleProp<ViewStyle> => [
    {
      borderRadius: cornerRadius,
      backgroundColor: tint?.edge ?? colors[palette.edge],
      paddingBottom: down ? 1 : depth,
      marginTop: down ? depth - 1 : 0,
      opacity: disabled ? 0.5 : 1,
    },
    // The light goes out while the key is down or cannot be pressed.
    lit && !down && !disabled ? glows[lit] : null,
    lifts
      ? webStyle({ transitionProperty: 'transform, box-shadow', transitionDuration: '200ms' })
      : null,
    lifts && state?.hovered && !down ? [styles.lifted, shadows.raised] : null,
    state?.focused ? [styles.focused, { outlineColor: colors.primary }] : null,
    style,
  ];
  const face = (
    <View
      style={[
        styles.face,
        { borderRadius: cornerRadius, backgroundColor: tint?.face ?? colors[palette.face] },
        lit ? { backgroundImage: gradients[lit] } : null,
        palette.outlined && !tint ? { borderWidth: 1, borderColor: colors[palette.edge] } : null,
        faceStyle,
      ]}>
      {children}
      {presses > 0 && !reduced ? (
        <View
          style={[StyleSheet.absoluteFill, styles.clip, { borderRadius: cornerRadius }]}
          pointerEvents="none">
          <Animated.View
            key={presses}
            style={[
              styles.ripple,
              { backgroundColor: lit || tint ? '#FFFFFF' : colors.primary },
              {
                animationName: keyframes.ripple,
                animationDuration: 520,
                animationTimingFunction: motion.out,
                animationFillMode: 'forwards',
              },
            ]}
          />
        </View>
      ) : null}
    </View>
  );

  if (!onPress) return <View style={shell(latched)}>{face}</View>;
  return (
    <Pressable
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled, ...accessibilityState }}
      disabled={disabled}
      hitSlop={hitSlop}
      onPress={onPress}
      onPressIn={() => setPresses((count) => count + 1)}
      style={(state: PressState) => shell(latched || state.pressed, state)}>
      {face}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  face: { alignItems: 'center', justifyContent: 'center' },
  focused: { outlineWidth: 2, outlineStyle: 'solid', outlineOffset: 2 },
  lifted: { transform: [{ translateY: -4 }] },
  clip: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  // A disc as wide as most keys are tall; the animation grows it past the edges.
  ripple: { width: 120, height: 120, borderRadius: 60 },
});
