import { css, cubicBezier, useReducedMotion } from 'react-native-reanimated';

/**
 * Motion tokens (docs/architecture/design-system.md, "Motion").
 *
 * Everything that moves by itself is a keyframe animation run by Reanimated: on a phone it is
 * computed off the JavaScript thread, and on the web it becomes a real CSS animation. Only
 * transform and opacity are animated, so nothing is laid out again while it moves.
 *
 * Every component that uses these asks `useMotion()` first and stands still when the person has
 * switched on "reduce motion".
 */
export const motion = {
  /** A press, a hover, a state change under the finger. */
  quick: 140,
  /** Something arriving: a screen, a row, a sheet. */
  base: 280,
  /** The slower arrivals a page opens with. */
  slow: 520,
  /** Arrives fast and settles softly. */
  out: cubicBezier(0.16, 1, 0.3, 1),
  /** Leaves and comes back evenly: for things that drift or breathe. */
  inOut: cubicBezier(0.45, 0, 0.55, 1),
} as const;

export const keyframes = {
  /** Content arriving: up a little, into view. */
  rise: css.keyframes({
    from: { opacity: 0, transform: [{ translateY: 14 }] },
    to: { opacity: 1, transform: [{ translateY: 0 }] },
  }),
  fade: css.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } }),
  /** Light spreading from where a key was pressed. */
  ripple: css.keyframes({
    from: { opacity: 0.32, transform: [{ scale: 0.2 }] },
    to: { opacity: 0, transform: [{ scale: 2.6 }] },
  }),
  /**
   * A key's backlight: it comes up, goes down, and rests. With each key starting a little after
   * its neighbour, the light crosses a keyboard as a band and leaves it dark behind.
   */
  backlight: css.keyframes({
    '0%': { opacity: 0.06 },
    '16%': { opacity: 1 },
    '38%': { opacity: 0.06 },
    '100%': { opacity: 0.06 },
  }),
  /** Something just chosen: it pops into place. */
  pop: css.keyframes({
    '0%': { opacity: 0, transform: [{ scale: 0.6 }] },
    '70%': { opacity: 1, transform: [{ scale: 1.08 }] },
    '100%': { opacity: 1, transform: [{ scale: 1 }] },
  }),
  /** Something live: a slow breath. */
  breathe: css.keyframes({
    '0%': { opacity: 0.45, transform: [{ scale: 1 }] },
    '50%': { opacity: 1, transform: [{ scale: 1.35 }] },
    '100%': { opacity: 0.45, transform: [{ scale: 1 }] },
  }),
  /**
   * A band of light crossing a surface, then a long rest. Distances are in the band's own
   * widths: it is a third as wide as the surface, so 400% carries it right across.
   */
  sheen: css.keyframes({
    '0%': { transform: [{ translateX: '-140%' }, { skewX: '-20deg' }] },
    '24%': { transform: [{ translateX: '440%' }, { skewX: '-20deg' }] },
    '100%': { transform: [{ translateX: '440%' }, { skewX: '-20deg' }] },
  }),
  /** The same band, steadily, across a placeholder that is loading (half the block's width). */
  shimmer: css.keyframes({
    from: { transform: [{ translateX: '-110%' }] },
    to: { transform: [{ translateX: '210%' }] },
  }),
  /** The text cursor. */
  caret: css.keyframes({
    '0%': { opacity: 1 },
    '49%': { opacity: 1 },
    '50%': { opacity: 0 },
    '100%': { opacity: 0 },
  }),
  /** The stage's glows wandering. */
  driftA: css.keyframes({
    '0%': { transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] },
    '50%': { transform: [{ translateX: 90 }, { translateY: 50 }, { scale: 1.18 }] },
    '100%': { transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] },
  }),
  driftB: css.keyframes({
    '0%': { transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1.1 }] },
    '50%': { transform: [{ translateX: -110 }, { translateY: 70 }, { scale: 0.92 }] },
    '100%': { transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1.1 }] },
  }),
};

/** Whether the person asked their phone or browser for less motion. */
export function useMotion(): { reduced: boolean } {
  return { reduced: useReducedMotion() };
}
