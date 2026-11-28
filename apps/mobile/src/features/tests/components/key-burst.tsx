import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { fonts, gradients, useMotion } from '@/ui';

/**
 * Where each key flies to (points from the middle, and how far it turns), and when it leaves.
 * Written out rather than drawn at random, so the burst is the same every time and nothing is
 * computed while rendering.
 */
const PIECES: {
  legend: string;
  x: number;
  y: number;
  turn: number;
  delay: number;
  lit: boolean;
}[] = [
  { legend: 'P', x: -140, y: -78, turn: -40, delay: 0, lit: true },
  { legend: 'A', x: -92, y: -104, turn: 24, delay: 40, lit: false },
  { legend: 'S', x: -36, y: -116, turn: -14, delay: 80, lit: true },
  { legend: 'S', x: 30, y: -114, turn: 18, delay: 20, lit: false },
  { legend: '✓', x: 88, y: -100, turn: -28, delay: 60, lit: true },
  { legend: 'E', x: 138, y: -72, turn: 36, delay: 100, lit: false },
  { legend: 'D', x: -150, y: -8, turn: 30, delay: 120, lit: false },
  { legend: '★', x: 150, y: -6, turn: -32, delay: 90, lit: true },
  { legend: '1', x: -118, y: 62, turn: -20, delay: 140, lit: true },
  { legend: '0', x: -48, y: 96, turn: 26, delay: 70, lit: false },
  { legend: '0', x: 40, y: 100, turn: -22, delay: 110, lit: true },
  { legend: '%', x: 116, y: 66, turn: 16, delay: 150, lit: false },
];

const BURST_MS = 1500;

/**
 * A small celebration for a test that was passed: a handful of keys fly out from the score and
 * fade. It plays once when it appears, cannot be touched, and is not drawn at all for people
 * who have asked for less motion. Place it inside the view it should burst from.
 */
export function KeyBurst() {
  const { reduced } = useMotion();
  if (reduced) return null;
  return (
    <View
      style={styles.origin}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {PIECES.map((piece, index) => (
        <Animated.View
          key={index}
          style={[
            styles.key,
            piece.lit ? { backgroundImage: gradients.accent } : styles.glass,
            {
              animationName: {
                '0%': {
                  opacity: 0,
                  transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 0.4 }],
                },
                '12%': {
                  opacity: 1,
                  transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }],
                },
                '100%': {
                  opacity: 0,
                  transform: [
                    { translateX: piece.x },
                    { translateY: piece.y },
                    { scale: 0.9 },
                    { rotate: `${piece.turn}deg` },
                  ],
                },
              },
              animationDuration: BURST_MS,
              animationDelay: piece.delay,
              animationTimingFunction: 'ease-out',
              animationFillMode: 'both',
            },
          ]}>
          <Text style={[styles.legend, piece.lit && styles.legendOnLit]}>{piece.legend}</Text>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // A point in the middle of the card; the keys start from it and stay inside the card.
  origin: { position: 'absolute', left: '50%', top: '46%', width: 0, height: 0 },
  key: {
    position: 'absolute',
    left: -15,
    top: -15,
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Glass on the dark stage: not theme colours.
  glass: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  legend: { color: '#FFFFFF', fontFamily: fonts.heading, fontSize: 14, includeFontPadding: false },
  legendOnLit: { color: '#121640' },
});
