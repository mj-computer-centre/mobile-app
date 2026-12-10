import { View } from 'react-native';

import type { PinchCatcherProps } from './pinch-catcher';

/**
 * Web: a plain view. A video on the website is another site's page in a frame, and a browser
 * tells nobody about a touch inside one, so there is no touch to take: the + key starts a zoom.
 */
export function PinchCatcher({ onCaughtChange: _never, ...props }: PinchCatcherProps) {
  return <View {...props} />;
}
