import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

const TAG = 'mcc-keep-screen-on';

/**
 * Keeps the screen from switching itself off while `on` is true: a phone that locks itself
 * while a student reads a long question would look, to a test that watches for leaving, like
 * the student going away.
 *
 * Returns whether the screen is being kept on: null until that is known (and while `on` is
 * false), false when it cannot be done. A phone can always do it; a browser can refuse (an old
 * one, or one in battery-saver mode), and the caller then tells the student to keep it awake.
 */
export function useKeepScreenOn(on: boolean): boolean | null {
  const [kept, setKept] = useState<boolean | null>(null);

  useEffect(() => {
    if (!on) return undefined;
    let live = true;
    const keep = () =>
      void activateKeepAwakeAsync(TAG).then(
        () => live && setKept(true),
        () => live && setKept(false),
      );
    keep();
    // A browser lets go of the screen whenever its page is hidden: ask again on the way back.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') keep();
    });
    return () => {
      live = false;
      subscription.remove();
      void deactivateKeepAwake(TAG).catch(() => undefined);
    };
  }, [on]);

  return on ? kept : null;
}
