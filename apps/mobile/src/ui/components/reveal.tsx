import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { keyframes, motion, useMotion } from '../motion';

export interface RevealProps {
  children: ReactNode;
  /** Place in a group that arrives one after another: each waits a little longer. */
  index?: number;
  /**
   * On the web, wait until the block is scrolled into view. Phone screens are short enough that
   * everything arrives when the screen does.
   */
  whenSeen?: boolean;
  /** The content stretches to the height of its holder: a card in a row of cards. */
  fills?: boolean;
  style?: StyleProp<ViewStyle>;
}

const STAGGER_MS = 70;
const MAX_STAGGERED = 8;

/** Content that arrives: up a little and into view, once. */
export function Reveal({
  children,
  index = 0,
  whenSeen = false,
  fills = false,
  style,
}: RevealProps) {
  const { reduced } = useMotion();
  const watch = whenSeen && Platform.OS === 'web' && !reduced;
  const holder = useRef<ComponentRef<typeof View>>(null);
  const [seen, setSeen] = useState(!watch);

  useEffect(() => {
    if (!watch) return;
    // On the web a View's ref is its element.
    const element = holder.current as unknown as Element | null;
    if (!element || typeof IntersectionObserver === 'undefined') {
      const timer = setTimeout(() => setSeen(true), 0);
      return () => clearTimeout(timer);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [watch]);

  if (reduced) return <View style={style}>{children}</View>;
  return (
    <View ref={holder} style={style}>
      <Animated.View
        style={[
          fills ? styles.fills : null,
          seen
            ? {
                animationName: keyframes.rise,
                animationDuration: motion.slow,
                animationDelay: Math.min(index, MAX_STAGGERED) * STAGGER_MS,
                animationTimingFunction: motion.out,
                animationFillMode: 'backwards',
              }
            : styles.unseen,
        ]}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fills: { flexGrow: 1 },
  unseen: { opacity: 0 },
});
