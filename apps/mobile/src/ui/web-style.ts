import { Platform, type ViewStyle } from 'react-native';

/**
 * Style properties only a browser understands, such as a CSS transition for hovering with a
 * mouse. On a phone they are left out altogether.
 */
export function webStyle(style: Record<string, string | number>): ViewStyle | null {
  return Platform.OS === 'web' ? (style as ViewStyle) : null;
}
