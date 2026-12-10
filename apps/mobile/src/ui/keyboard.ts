import { useEffect, useState, type ComponentRef, type RefObject } from 'react';
import { Keyboard, Platform, type KeyboardEvent, type View } from 'react-native';

type ViewRef = RefObject<ComponentRef<typeof View> | null>;

/**
 * How much of the view behind `ref` the keyboard covers, in points: 0 while it is hidden.
 *
 * Android apps draw edge to edge now, so the window is no longer made smaller for the keyboard
 * and a screen has to leave the room itself, or the field being typed in sits under the keys.
 * The view is measured on the screen, not taken from its layout, so the answer is right under a
 * header, above a tab bar and inside a sheet alike. A browser moves the page by itself: there
 * this is always 0.
 *
 * Known limit: the keyboard's place is given on the whole screen and the view's in the app's
 * window. They are the same thing while the app fills the screen, which is how it is used. In
 * Android's split screen with the app in the lower half, or in a floating window, the room left
 * is too small by the window's distance from the top (backlog DSN-12).
 */
export function useKeyboardOverlap(ref: ViewRef): number {
  const [overlap, setOverlap] = useState(0);

  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    // iOS says so before the keyboard moves, which lets the page move with it; Android only
    // says so once it has.
    const early = Platform.OS === 'ios';
    const onShow = (event: KeyboardEvent) => {
      const top = event.endCoordinates.screenY;
      const view = ref.current;
      if (!view) return;
      view.measureInWindow((_x, y, _width, height) => {
        setOverlap(Math.max(0, Math.round(y + height - top)));
      });
    };
    const shown = Keyboard.addListener(early ? 'keyboardWillShow' : 'keyboardDidShow', onShow);
    const hidden = Keyboard.addListener(early ? 'keyboardWillHide' : 'keyboardDidHide', () =>
      setOverlap(0),
    );
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, [ref]);

  return overlap;
}
