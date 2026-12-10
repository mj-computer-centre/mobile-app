import { requireNativeView, requireOptionalNativeModule } from 'expo';
import { View, type ViewProps } from 'react-native';

export interface PinchCatcherProps extends ViewProps {
  /**
   * True: a second finger landed, and the touch was taken from what is inside (it was sent
   * "cancelled" and hears no more of this touch). False: that touch is over.
   */
  onCaughtChange?: (event: { nativeEvent: { caught: boolean } }) => void;
}

// The app's own native view (apps/mobile/modules/mcc-pinch-catcher). Missing in a build made
// before it existed: a plain view then stands in, nothing is ever caught, and a pinch on the
// bare video does nothing (the + key still starts a zoom).
const NativeCatcher = requireOptionalNativeModule('MccPinchCatcher')
  ? requireNativeView<PinchCatcherProps>('MccPinchCatcher')
  : null;

/**
 * A view that takes a two-finger touch away from what is inside it.
 *
 * A WebView keeps every touch that starts on it, so the app cannot act on a pinch over a video
 * without the video's page acting on the same fingers. Around the video, this view lets one
 * finger through and takes the touch for the app when a second lands. It only takes and tells:
 * what the pinch does is the caller's (features/player/components/zoom-surface.tsx).
 */
export function PinchCatcher({ onCaughtChange, ...props }: PinchCatcherProps) {
  if (!NativeCatcher) return <View {...props} />;
  return <NativeCatcher {...props} onCaughtChange={onCaughtChange} />;
}
