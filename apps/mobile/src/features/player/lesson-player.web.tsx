import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { MAX_CONTENT_WIDTH, useTheme } from '@/ui';

import type { LessonPlayerProps } from './lesson-player';
import { PROGRESS_EVERY_MS } from './progress-interval';

const PLAYER_ORIGINS = ['https://www.youtube-nocookie.com', 'https://www.youtube.com'];
// YouTube's player states, as its messages report them.
const ENDED = 0;
const PAUSED = 2;

/**
 * Web: a privacy-enhanced embed that fills the width it is given at 16:9. Browsers do not let
 * a page stop links inside a cross-origin iframe, so the no-exit guarantee applies to the
 * Android app only.
 *
 * With `enablejsapi`, the embed posts where it is (`infoDelivery` messages) once the page says
 * it is listening; that is how the website saves a student's place, as the app does.
 */
export function LessonPlayer({ videoId, startAt = 0, onProgress }: LessonPlayerProps) {
  const { colors } = useTheme();
  const frame = useRef<HTMLIFrameElement | null>(null);
  const place = useRef<{ position: number; duration: number | null; sentAt: number } | null>(null);
  // Read once: a new start would reload the video.
  const [start] = useState(() => Math.floor(startAt));
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  const src =
    `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}` +
    `?rel=0&modestbranding=1&playsinline=1&enablejsapi=1&origin=${encodeURIComponent(origin)}` +
    (start > 0 ? `&start=${start}` : '');

  const onMessage = useEffectEvent((event: MessageEvent) => {
    if (!PLAYER_ORIGINS.includes(event.origin) || event.source !== frame.current?.contentWindow)
      return;
    let message: { event?: string; info?: Record<string, unknown> | number } | null = null;
    try {
      message = typeof event.data === 'string' ? JSON.parse(event.data) : null;
    } catch {
      return;
    }
    if (message?.event !== 'infoDelivery' || typeof message.info !== 'object') return;
    const { currentTime, duration, playerState } = message.info;
    const now = Date.now();
    const last = place.current;
    const position = typeof currentTime === 'number' ? currentTime : (last?.position ?? 0);
    const length =
      typeof duration === 'number' && duration > 0 ? duration : (last?.duration ?? null);
    const stopped = playerState === PAUSED || playerState === ENDED;
    const due = !last || now - last.sentAt >= PROGRESS_EVERY_MS;
    if (stopped || due) {
      place.current = { position, duration: length, sentAt: now };
      onProgress?.(playerState === ENDED && length ? length : position, length);
    } else {
      place.current = { ...last, position, duration: length };
    }
  });

  const reportLast = useEffectEvent(() => {
    const last = place.current;
    if (last) onProgress?.(last.position, last.duration);
  });

  useEffect(() => {
    const listener = (event: MessageEvent) => onMessage(event);
    window.addEventListener('message', listener);
    // The embed starts sending its place once told someone is listening; it may not be ready
    // the first time, so ask again for a few seconds.
    let tries = 0;
    const hello = setInterval(() => {
      tries += 1;
      frame.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'listening', id: videoId, channel: 'widget' }),
        '*',
      );
      if (tries >= 10 || place.current) clearInterval(hello);
    }, 1000);
    return () => {
      clearInterval(hello);
      window.removeEventListener('message', listener);
      reportLast();
    };
  }, [videoId]);

  return (
    <View style={[styles.frame, { backgroundColor: colors.surfaceMuted }]}>
      <iframe
        ref={frame}
        title="Lesson video"
        src={src}
        width="100%"
        height="100%"
        style={{ border: 0, position: 'absolute', inset: 0 }}
        allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    aspectRatio: 16 / 9,
    overflow: 'hidden',
  },
});
