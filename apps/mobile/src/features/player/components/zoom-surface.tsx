import { clampOffset, clampZoom, settleZoom, zoomAbout } from '@mcc/shared';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  StyleSheet,
  View,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { PinchCatcher } from '@/lib/platform/pinch-catcher';
import { motion, useMotion } from '@/ui';

/** A press that moved less than this, and was this short, is a tap. */
const TAP_SLOP = 8;
const TAP_MS = 300;

interface Finger {
  x: number;
  y: number;
}

function fingers(event: GestureResponderEvent): Finger[] {
  return event.nativeEvent.touches.map((touch) => ({ x: touch.pageX, y: touch.pageY }));
}

function centreOf(touches: Finger[]): Finger {
  const count = Math.max(1, touches.length);
  return {
    x: touches.reduce((sum, touch) => sum + touch.x, 0) / count,
    y: touches.reduce((sum, touch) => sum + touch.y, 0) / count,
  };
}

function spreadOf(touches: Finger[]): number {
  const [first, second] = touches;
  return first && second ? Math.hypot(second.x - first.x, second.y - first.y) : 0;
}

/** Where a value comes to rest: at once for someone who asked for less motion. */
function settled(value: number, reduced: boolean): number {
  return reduced ? value : withTiming(value, { duration: motion.quick });
}

/**
 * The frame a video is zoomed in: the video is drawn bigger than the frame, and the frame shows
 * the part that fits.
 *
 * Two fingers pinch the picture bigger or smaller about the point between them, from the whole
 * picture too. There the video's own page has every touch (its buttons and time bar need
 * them), so the pinch catcher around the video takes the touch from the page when a second
 * finger lands and says so; only then is the pinch this frame's. Where there is no catcher (the
 * website, an app built before it) nothing is caught, and the + key starts a zoom.
 *
 * While zoomed, a sheet of glass lies over the video and takes every touch: one finger drags
 * the picture, two fingers pinch it, a tap pauses or plays. The video's own buttons are under
 * the glass and cannot be reached, which is why the glass is only there while zoomed.
 */
export function ZoomSurface({
  zoom,
  onZoomChange,
  onTap,
  style,
  children,
}: {
  /** How much bigger than the frame the video is drawn: 1 is the whole picture. */
  zoom: number;
  /** A pinch ended here. */
  onZoomChange: (zoom: number) => void;
  /** A tap on the zoomed picture. */
  onTap: () => void;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const { reduced } = useMotion();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const scale = useSharedValue(1);
  const offsetX = useSharedValue(0);
  const offsetY = useSharedValue(0);
  const frame = useRef<ComponentRef<typeof View>>(null);
  // The frame's middle on the screen, read as a touch begins: fingers are known by where they
  // are on the screen, and a pinch is about where they are in the frame.
  const middle = useRef<Finger | null>(null);
  // True while the pinch catcher holds a touch it took from the video's page.
  const caught = useRef(false);
  // The touch in progress: where the fingers were at the last move, and whether it is a tap.
  const touch = useRef<{
    count: number;
    centre: Finger;
    spread: number;
    startedAt: number;
    travelled: number;
  } | null>(null);

  // The keys changed the zoom, or the frame changed size (turned, or made full screen): the
  // picture goes to the new size, and back inside the frame if that left it hanging out.
  useEffect(() => {
    scale.set(settled(zoom, reduced));
    offsetX.set(settled(clampOffset(offsetX.get(), zoom, size.width), reduced));
    offsetY.set(settled(clampOffset(offsetY.get(), zoom, size.height), reduced));
  }, [zoom, size.width, size.height, reduced, scale, offsetX, offsetY]);

  const moved = useAnimatedStyle(() => ({
    transform: [
      { translateX: offsetX.get() },
      { translateY: offsetY.get() },
      { scale: scale.get() },
    ],
  }));

  const begin = (event: GestureResponderEvent) => {
    const touches = fingers(event);
    touch.current = {
      count: touches.length,
      centre: centreOf(touches),
      spread: spreadOf(touches),
      startedAt: Date.now(),
      // A touch that begins with two fingers (a pinch on the whole picture) is never a tap.
      travelled: touches.length > 1 ? TAP_SLOP : 0,
    };
    middle.current = null;
    frame.current?.measure((_x, _y, width, height, pageX, pageY) => {
      middle.current = { x: pageX + width / 2, y: pageY + height / 2 };
    });
  };

  const move = (event: GestureResponderEvent) => {
    const touches = fingers(event);
    const last = touch.current;
    const centre = centreOf(touches);
    const spread = spreadOf(touches);
    // A finger joined or left: measure from here, so the picture does not jump.
    if (!last || last.count !== touches.length) {
      touch.current = {
        count: touches.length,
        centre,
        spread,
        startedAt: last?.startedAt ?? Date.now(),
        // A second finger is never a tap.
        travelled: (last?.travelled ?? 0) + (touches.length > 1 ? TAP_SLOP : 0),
      };
      return;
    }
    const from = scale.get();
    const next =
      touches.length > 1 && last.spread > 0 && spread > 0
        ? clampZoom(from * (spread / last.spread))
        : from;
    const dx = centre.x - last.centre.x;
    const dy = centre.y - last.centre.y;
    // Bigger or smaller about the point between the fingers, then along with them. Until the
    // frame's place is known, about the picture's own centre, which moves nothing.
    const x = offsetX.get();
    const y = offsetY.get();
    const about = middle.current;
    const focalX = about ? last.centre.x - about.x : x;
    const focalY = about ? last.centre.y - about.y : y;
    scale.set(next);
    offsetX.set(clampOffset(zoomAbout(x, focalX, next / from) + dx, next, size.width));
    offsetY.set(clampOffset(zoomAbout(y, focalY, next / from) + dy, next, size.height));
    touch.current = {
      ...last,
      centre,
      spread,
      travelled: last.travelled + Math.abs(dx) + Math.abs(dy),
    };
  };

  const end = () => {
    const last = touch.current;
    touch.current = null;
    if (!last) return;
    if (last.travelled < TAP_SLOP && Date.now() - last.startedAt < TAP_MS) {
      onTap();
      return;
    }
    const rest = settleZoom(scale.get());
    if (rest !== zoom) {
      onZoomChange(rest);
      return;
    }
    // The same zoom as before (a pinch on the whole picture that was let go almost at once):
    // nothing above will put the picture back, so it is put back here.
    scale.set(settled(rest, reduced));
    offsetX.set(settled(clampOffset(offsetX.get(), rest, size.width), reduced));
    offsetY.set(settled(clampOffset(offsetY.get(), rest, size.height), reduced));
  };

  // On the whole picture, a touch is this frame's only once the catcher has taken it.
  const pinchIsOurs = (event: GestureResponderEvent) =>
    caught.current && event.nativeEvent.touches.length > 1;

  return (
    <View
      ref={frame}
      style={[styles.frame, style]}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setSize({ width: Math.round(width), height: Math.round(height) });
      }}
      onStartShouldSetResponder={pinchIsOurs}
      onMoveShouldSetResponder={pinchIsOurs}
      onResponderTerminationRequest={() => false}
      onResponderGrant={begin}
      onResponderMove={move}
      onResponderRelease={end}
      onResponderTerminate={end}>
      <PinchCatcher
        style={styles.picture}
        onCaughtChange={(event) => {
          caught.current = event.nativeEvent.caught;
        }}>
        <Animated.View style={[styles.picture, moved]}>{children}</Animated.View>
      </PinchCatcher>
      {zoom > 1 ? (
        <View
          style={StyleSheet.absoluteFill}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Zoomed video"
          accessibilityHint="Drag to move the picture. Pinch to make it bigger or smaller. Tap to pause or play."
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={begin}
          onResponderMove={move}
          onResponderRelease={end}
          onResponderTerminate={end}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden' },
  picture: { flex: 1 },
});
