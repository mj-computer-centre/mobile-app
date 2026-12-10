import { useNavigation } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useEffect, useEffectEvent, useState } from 'react';
import { BackHandler } from 'react-native';

/**
 * Full screen for the video, kept by the app (not by YouTube's page, whose full screen the app
 * could not zoom or draw keys on). The app is portrait-only; entering full screen turns the
 * phone's picture sideways and leaving turns it back. The phone's Back key leaves full screen
 * before it leaves the lesson. The screen that shows the player hides its header while
 * `fullscreen` is true.
 */
export function useFullscreen(): { fullscreen: boolean; setFullscreen: (on: boolean) => void } {
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    void ScreenOrientation.lockAsync(
      fullscreen
        ? ScreenOrientation.OrientationLock.LANDSCAPE
        : ScreenOrientation.OrientationLock.PORTRAIT_UP,
    ).catch(() => undefined);
  }, [fullscreen]);

  // The lesson closed while full screen (the next video replaced it, or a link opened another
  // page): the next screen must not be left sideways.
  useEffect(
    () => () => {
      void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(
        () => undefined,
      );
    },
    [],
  );

  // Another screen opened over the lesson (a notification, a link): it must not be shown
  // sideways, nor have its first Back press taken by a full screen it cannot see.
  const navigation = useNavigation();
  useEffect(() => navigation.addListener('blur', () => setFullscreen(false)), [navigation]);

  const leave = useEffectEvent(() => setFullscreen(false));
  useEffect(() => {
    if (!fullscreen) return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      leave();
      return true;
    });
    return () => subscription.remove();
  }, [fullscreen]);

  return { fullscreen, setFullscreen };
}
