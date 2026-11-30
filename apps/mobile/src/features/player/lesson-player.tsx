import { isAllowedPlayerRequest } from '@mcc/shared';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import YoutubePlayer, { type YoutubeIframeRef } from 'react-native-youtube-iframe';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';

import { getEnv } from '@/lib/env';
import { MAX_CONTENT_WIDTH, useTheme } from '@/ui';

import { PROGRESS_EVERY_MS } from './progress-interval';
import { useFullscreenOrientation } from './use-fullscreen-orientation';

export interface LessonPlayerProps {
  videoId: string;
  onEnded?: () => void;
  onError?: (reason: string) => void;
  /** Drawn over the player when the video ends, hiding YouTube's own end screen. */
  endOverlay?: ReactNode;
  /** The second to start at: where the student left the video. Read once, when it loads. */
  startAt?: number;
  /**
   * Where the student is, in seconds, with the video's length: every few seconds while it plays,
   * when it pauses or ends, and when the player closes.
   */
  onProgress?: (positionSeconds: number, durationSeconds: number | null) => void;
}

/**
 * Plays a YouTube video inside the app and never lets a tap leave it (docs/architecture/
 * video-playback.md). Three things make that hold:
 *  1. every navigation the WebView attempts goes through isAllowedPlayerRequest;
 *  2. new windows (target=_blank, window.open) are switched off, so they fall back into rule 1
 *     instead of opening the browser;
 *  3. the library's iOS handler that opens youtube.com links in the YouTube app is replaced.
 * The WebView keeps originWhitelist ['*'] (the library's value): a narrower list would hand
 * non-matching URLs to the phone, which is exactly the exit we are closing.
 */
export function LessonPlayer({
  videoId,
  onEnded,
  onError,
  endOverlay,
  startAt = 0,
  onProgress,
}: LessonPlayerProps) {
  const { colors } = useTheme();
  const window = useWindowDimensions();
  // The player is as wide as the space it is given (a column on a tablet, the screen on a
  // phone). Until that has been measured, the window's width is the best guess.
  const [measured, setMeasured] = useState(0);
  const [ended, setEnded] = useState(false);
  const onFullScreenChange = useFullscreenOrientation();
  const { playerPageUrl } = getEnv();
  const player = useRef<YoutubeIframeRef | null>(null);
  const [playing, setPlaying] = useState(false);
  // The last place read, reported again when the player closes (it cannot be asked then).
  const lastPlace = useRef<{ position: number; duration: number | null } | null>(null);

  function report(position: number, duration: number | null) {
    lastPlace.current = { position, duration };
    onProgress?.(position, duration);
  }
  async function readPlace() {
    try {
      const [position, duration] = await Promise.all([
        player.current?.getCurrentTime(),
        player.current?.getDuration(),
      ]);
      if (typeof position === 'number')
        report(position, duration && duration > 0 ? duration : null);
    } catch {
      // The player is closing or not ready; the next reading will do.
    }
  }

  const readPlaceNow = useEffectEvent(() => void readPlace());
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(readPlaceNow, PROGRESS_EVERY_MS);
    return () => clearInterval(timer);
  }, [playing]);

  const reportLast = useEffectEvent(() => {
    const last = lastPlace.current;
    if (last) onProgress?.(last.position, last.duration);
  });
  useEffect(() => () => reportLast(), []);

  const width = measured > 0 ? measured : Math.min(window.width, MAX_CONTENT_WIDTH);
  const height = Math.round((width * 9) / 16);

  const onShouldStartLoadWithRequest = (request: ShouldStartLoadRequest) =>
    isAllowedPlayerRequest({ url: request.url, isTopFrame: request.isTopFrame }, playerPageUrl);

  return (
    <View
      onLayout={(event) => setMeasured(Math.round(event.nativeEvent.layout.width))}
      style={[styles.frame, { height, backgroundColor: colors.surfaceMuted }]}>
      <YoutubePlayer
        key={videoId}
        height={height}
        videoId={videoId}
        ref={player}
        play
        baseUrlOverride={playerPageUrl}
        initialPlayerParams={{
          rel: false,
          modestbranding: true,
          iv_load_policy: 3,
          ...(startAt > 0 ? { start: Math.floor(startAt) } : {}),
        }}
        onChangeState={(state: string) => {
          setPlaying(state === 'playing');
          if (state === 'ended') {
            setEnded(true);
            const duration = lastPlace.current?.duration ?? null;
            if (duration) report(duration, duration);
            else void readPlace();
            onEnded?.();
          } else if (state === 'playing') {
            setEnded(false);
          } else if (state === 'paused') {
            void readPlace();
          }
        }}
        onError={(reason: string) => onError?.(reason)}
        onFullScreenChange={onFullScreenChange}
        webViewProps={{
          onShouldStartLoadWithRequest,
          setSupportMultipleWindows: false,
          onOpenWindow: () => undefined,
          allowsLinkPreview: false,
        }}
      />
      {ended && endOverlay ? (
        <View style={[StyleSheet.absoluteFill, styles.overlay, { backgroundColor: colors.hero }]}>
          {endOverlay}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', overflow: 'hidden' },
  overlay: { alignItems: 'center', justifyContent: 'center', padding: 16 },
});
