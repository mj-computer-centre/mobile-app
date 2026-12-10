import { isAllowedPlayerRequest, MIN_ZOOM } from '@mcc/shared';
import { useIsFocused } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import YoutubePlayer, { type YoutubeIframeRef } from 'react-native-youtube-iframe';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';

import { getEnv } from '@/lib/env';
import { useKeepScreenOn } from '@/lib/platform/keep-screen-on';
import { MAX_CONTENT_WIDTH, useTheme } from '@/ui';

import { CONTROL_STRIP_WIDTH, PlayerControls } from './components/player-controls';
import { ZoomSurface } from './components/zoom-surface';
import { PROGRESS_EVERY_MS } from './progress-interval';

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
  /**
   * Whether the video fills the screen, and the key that changes it. The screen that holds the
   * player keeps this (features/player/use-fullscreen.ts): it hides its header and everything
   * else while it is true. Left out, the player has no full-screen key (the website, where the
   * browser's own full screen is used).
   */
  fullscreen?: boolean;
  onFullscreenChange?: (fullscreen: boolean) => void;
}

/** How long a pause on the video must last before the app takes it as meant. */
const PAUSE_SETTLES_MS = 700;
/** The player is made again at most this many times; after that it is left as it is. */
const MAX_REMAKES = 3;
/** On a page, the video takes at most this share of the screen's height (a tablet on its side). */
const MAX_SHARE_OF_HEIGHT = 0.55;

/**
 * Plays a YouTube video inside the app and never lets a tap leave it (docs/architecture/
 * video-playback.md). Three things make that hold:
 *  1. every navigation the WebView attempts goes through isAllowedPlayerRequest;
 *  2. new windows (target=_blank, window.open) are switched off, so they fall back into rule 1
 *     instead of opening the browser;
 *  3. the library's iOS handler that opens youtube.com links in the YouTube app is replaced.
 * The WebView keeps originWhitelist ['*'] (the library's value): a narrower list would hand
 * non-matching URLs to the phone, which is exactly the exit we are closing.
 *
 * Full screen and zoom are the app's own, drawn around the WebView: YouTube's full-screen
 * button is switched off, because a page that fills the screen by itself can be neither zoomed
 * nor given keys by the app.
 */
export function LessonPlayer({
  videoId,
  onEnded,
  onError,
  endOverlay,
  startAt = 0,
  onProgress,
  fullscreen = false,
  onFullscreenChange,
}: LessonPlayerProps) {
  const { colors } = useTheme();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // On a page the player is as wide as the space it is given. Until that has been measured,
  // the window's width is the best guess.
  const [measured, setMeasured] = useState(0);
  const [ended, setEnded] = useState(false);
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const { playerPageUrl } = getEnv();
  const player = useRef<YoutubeIframeRef | null>(null);
  const [playing, setPlaying] = useState(false);
  // What the player is asked to do. It follows what the video does (a pause pressed on the
  // video itself), so that a tap on the zoomed picture always asks for the opposite.
  const [wanted, setWanted] = useState(true);
  // A pause on the video itself is copied into `wanted` only once it has lasted: dragging
  // YouTube's time bar says "paused" for a moment before it plays on, and answering that with
  // a pause of our own would stop the video the student has just moved.
  const pauseSettles = useRef<ReturnType<typeof setTimeout> | null>(null);
  const forgetPause = () => {
    if (pauseSettles.current) clearTimeout(pauseSettles.current);
    pauseSettles.current = null;
  };
  useEffect(() => forgetPause, []);
  // How many times the player was made again after its WebView arrived somewhere else.
  const [remade, setRemade] = useState(0);
  // Another screen in front of the lesson (its notes, a comment's thread): the video waits, and
  // carries on when the student comes back, if it was playing when they left.
  const inFront = useIsFocused();
  // A phone switches its screen off after a minute without a touch, and watching a video is
  // exactly that. Kept on while the video plays, and while it waits for more of itself to
  // arrive: letting go then would switch the screen off in the middle of a class.
  const [showing, setShowing] = useState(false);
  useKeepScreenOn(showing);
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

  // Full screen: the biggest 16:9 picture that fits inside the phone's own edges, beside the
  // strip of keys. The player page draws its video 16:9 across its width, so a WebView any
  // wider than that for its height would push the bottom of the video, and YouTube's time bar
  // with it, off the screen.
  const roomWide = window.width - insets.left - insets.right - CONTROL_STRIP_WIDTH;
  const roomHigh = window.height - insets.top - insets.bottom;
  const fullWidth = Math.floor(Math.min(roomWide, (roomHigh * 16) / 9));
  // On a page: 16:9 across the width given, but never most of a short, wide screen.
  const given = measured > 0 ? measured : Math.min(window.width, MAX_CONTENT_WIDTH);
  const pageHeight = Math.round(Math.min((given * 9) / 16, window.height * MAX_SHARE_OF_HEIGHT));
  const width = fullscreen ? fullWidth : Math.round((pageHeight * 16) / 9);
  const height = fullscreen ? Math.floor((fullWidth * 9) / 16) : pageHeight;

  const onShouldStartLoadWithRequest = (request: ShouldStartLoadRequest) =>
    isAllowedPlayerRequest({ url: request.url, isTopFrame: request.isTopFrame }, playerPageUrl);
  // The WebView asks before each navigation, but on Android it waits a quarter of a second for
  // the answer and then goes ahead by itself. So where it actually arrives is looked at too: a
  // page that is not the player page is thrown away and the player is made again.
  const onLoadStart = (event: { nativeEvent: { url: string } }) => {
    const arrived = { url: event.nativeEvent.url, isTopFrame: true };
    if (!isAllowedPlayerRequest(arrived, playerPageUrl)) {
      setRemade((count) => Math.min(count + 1, MAX_REMAKES));
    }
  };

  return (
    <View
      onLayout={(event) => setMeasured(Math.round(event.nativeEvent.layout.width))}
      style={[
        fullscreen ? styles.full : styles.page,
        { backgroundColor: colors.hero },
        fullscreen && {
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}>
      <View style={[styles.stage, fullscreen ? styles.stageFull : null]}>
        <ZoomSurface
          zoom={zoom}
          onZoomChange={setZoom}
          onTap={() => setWanted(!playing)}
          style={{ width, height }}>
          <YoutubePlayer
            key={`${videoId}:${remade}`}
            height={height}
            width={width}
            videoId={videoId}
            ref={player}
            play={wanted && inFront}
            baseUrlOverride={playerPageUrl}
            initialPlayerParams={{
              rel: false,
              modestbranding: true,
              iv_load_policy: 3,
              // The app's own full-screen key is under the video.
              preventFullScreen: true,
              ...(startAt > 0 ? { start: Math.floor(startAt) } : {}),
            }}
            onChangeState={(state: string) => {
              forgetPause();
              setPlaying(state === 'playing');
              setShowing(state === 'playing' || state === 'buffering');
              if (state === 'ended') {
                setEnded(true);
                // Over: coming back from another screen must not start it again from the top.
                setWanted(false);
                const duration = lastPlace.current?.duration ?? null;
                if (duration) report(duration, duration);
                else void readPlace();
                onEnded?.();
              } else if (state === 'playing') {
                setEnded(false);
                setWanted(true);
              } else if (state === 'paused') {
                // A pause the app itself asked for, on the way to another screen, is not the
                // student's: the video is still wanted when they come back.
                if (inFront) {
                  pauseSettles.current = setTimeout(() => setWanted(false), PAUSE_SETTLES_MS);
                }
                void readPlace();
              }
            }}
            onError={(reason: string) => onError?.(reason)}
            webViewProps={{
              onShouldStartLoadWithRequest,
              onLoadStart,
              setSupportMultipleWindows: false,
              onOpenWindow: () => undefined,
              allowsLinkPreview: false,
            }}
          />
        </ZoomSurface>
        {ended && endOverlay ? (
          <View style={[StyleSheet.absoluteFill, styles.overlay, { backgroundColor: colors.hero }]}>
            {endOverlay}
          </View>
        ) : null}
      </View>
      <PlayerControls
        zoom={zoom}
        onZoom={setZoom}
        fullscreen={onFullscreenChange ? fullscreen : undefined}
        onFullscreen={onFullscreenChange}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // On a page: the video, with its bar of keys under it.
  page: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', overflow: 'hidden' },
  // Full screen: the video, with its strip of keys on the right.
  full: { flex: 1, flexDirection: 'row' },
  stage: { alignItems: 'center', justifyContent: 'center' },
  stageFull: { flex: 1 },
  overlay: { alignItems: 'center', justifyContent: 'center', padding: 16 },
});
