import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

import { useTheme, type ColorName } from '../theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export interface IconProps {
  name: IconName;
  size?: number;
  color?: ColorName;
  /** A tint's own colour (its `ink`), for an icon on a tinted background. Wins over `color`. */
  ink?: string | undefined;
}

export function Icon({ name, size = 22, color = 'text', ink }: IconProps) {
  const { colors } = useTheme();
  return <MaterialCommunityIcons name={name} size={size} color={ink ?? colors[color]} />;
}
