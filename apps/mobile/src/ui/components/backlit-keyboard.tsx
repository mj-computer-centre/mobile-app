import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { keyframes, motion, useMotion } from '../motion';
import { fonts, gradients, useTheme } from '../theme';

const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'] as const;
const KEYS_IN_TOP_ROW = ROWS[0].length;
/** One pass of the backlight, and the rest before the next. */
const WAVE_MS = 5600;
/** How much later the light reaches each key to the right, and each row down. */
const COLUMN_MS = 190;
const ROW_MS = 140;

export interface BacklitKeyboardProps {
  /** Points available across. The keys take their size from it. */
  width: number;
  /** The key being pressed now: a letter, a space for the space bar, or null. */
  pressed?: string | null;
  /** Holds the backlight still: for a screen that is not the one in front. */
  paused?: boolean;
}

/**
 * A keyboard with its lights on, as a picture: three rows of letters and a space bar, lying
 * back a little. The backlight runs across it in a slow wave, and the key named by `pressed`
 * goes down and lights up in marigold, so the board can be seen typing what a headline says.
 * It is decoration: nothing on it can be pressed, and screen readers pass over it.
 */
export function BacklitKeyboard({ width, pressed = null, paused = false }: BacklitKeyboardProps) {
  const { reduced } = useMotion();
  const unit = Math.max(20, Math.min(60, Math.floor((width - 9 * 6) / KEYS_IN_TOP_ROW)));
  const gap = unit >= 44 ? 8 : unit >= 30 ? 6 : 4;
  const down = pressed?.toUpperCase() ?? null;

  return (
    <View
      style={[styles.board, { gap }]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden>
      {ROWS.map((row, rowIndex) => (
        <View key={row} style={[styles.row, { gap, marginLeft: rowIndex * (unit + gap) * 0.5 }]}>
          {[...row].map((letter, column) => (
            <LitKey
              key={letter}
              legend={letter}
              unit={unit}
              width={unit}
              down={down === letter}
              paused={paused}
              // The light reaches a key later the further right and the lower it is.
              delay={reduced ? null : column * COLUMN_MS + rowIndex * ROW_MS}
            />
          ))}
        </View>
      ))}
      <View style={[styles.row, { marginLeft: (unit + gap) * 2.2 }]}>
        <LitKey
          legend=""
          unit={unit}
          width={unit * 5 + gap * 4}
          down={down === ' '}
          paused={paused}
          delay={reduced ? null : 4 * COLUMN_MS + 3 * ROW_MS}
        />
      </View>
    </View>
  );
}

const LitKey = memo(function LitKey({
  legend,
  unit,
  width,
  down,
  paused,
  delay,
}: {
  legend: string;
  unit: number;
  width: number;
  down: boolean;
  paused: boolean;
  /** Milliseconds before this key's light first comes up; null leaves it steady. */
  delay: number | null;
}) {
  const { colors } = useTheme();
  const corner = Math.round(unit * 0.24);
  return (
    <View
      style={[
        styles.key,
        { width, height: unit, borderRadius: corner },
        down && { transform: [{ translateY: Math.max(2, unit * 0.07) }] },
      ]}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.light,
          { borderRadius: corner, backgroundImage: gradients.primary },
          delay === null
            ? styles.steady
            : {
                animationName: keyframes.backlight,
                animationDuration: WAVE_MS,
                animationDelay: delay,
                animationTimingFunction: motion.inOut,
                animationIterationCount: 'infinite',
                animationFillMode: 'backwards',
                animationPlayState: paused ? 'paused' : 'running',
              },
        ]}
      />
      {down ? (
        <View
          style={[
            StyleSheet.absoluteFill,
            { borderRadius: corner, backgroundImage: gradients.accent },
          ]}
        />
      ) : null}
      {legend ? (
        <Text
          style={[
            styles.legend,
            { fontSize: Math.round(unit * 0.38), lineHeight: Math.round(unit * 0.5) },
            down && { color: colors.onAccent },
          ]}>
          {legend}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  // Lying back, as a keyboard does on a desk.
  board: { transform: [{ perspective: 900 }, { rotateX: '26deg' }, { rotateZ: '-3deg' }] },
  row: { flexDirection: 'row' },
  // Glass on the dark stage: these are not theme colours.
  key: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  light: { opacity: 0.06 },
  steady: { opacity: 0.4 },
  legend: {
    color: 'rgba(255, 255, 255, 0.92)',
    fontFamily: fonts.heading,
    includeFontPadding: false,
  },
});
