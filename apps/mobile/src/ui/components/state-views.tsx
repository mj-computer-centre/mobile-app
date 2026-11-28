import { toAppError } from '@mcc/shared';
import {
  ActivityIndicator,
  StyleSheet,
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated from 'react-native-reanimated';

import { keyframes, useMotion } from '../motion';
import { radius, spacing, useTheme } from '../theme';
import { AppText } from './app-text';
import { Button } from './button';
import type { IconName } from './icon';
import { IconChip } from './icon-chip';

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.centre} accessibilityRole="progressbar" accessibilityLabel={label}>
      <ActivityIndicator color={colors.primary} size="large" />
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const appError = toAppError(error);
  return (
    <View style={styles.centre}>
      <IconChip
        name={appError.code === 'network' ? 'wifi-off' : 'alert-circle-outline'}
        tone={appError.code === 'network' ? 'neutral' : 'danger'}
        size={56}
      />
      <AppText style={styles.message}>{appError.message}</AppText>
      {onRetry ? (
        <Button label="Try again" variant="secondary" icon="refresh" onPress={onRetry} />
      ) : null}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: IconName;
  title: string;
  message?: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View style={styles.centre}>
      <IconChip name={icon} tone="neutral" size={56} />
      <AppText variant="heading" style={styles.message}>
        {title}
      </AppText>
      {message ? (
        <AppText color="textMuted" style={styles.message}>
          {message}
        </AppText>
      ) : null}
      {action ? <Button label={action.label} onPress={action.onPress} /> : null}
    </View>
  );
}

/**
 * A grey block standing in for content that is loading, in the shape the content will take, so
 * the page does not jump when it arrives. A band of light crosses it, unless the phone asks for
 * less motion.
 */
export function Skeleton({
  width = '100%',
  height = 16,
  rounded = radius.sm,
  style,
}: {
  width?: DimensionValue;
  height?: DimensionValue;
  rounded?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, dark } = useTheme();
  const { reduced } = useMotion();

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.skeleton,
        { width, height, borderRadius: rounded, backgroundColor: colors.surfaceMuted },
        style,
      ]}>
      {reduced ? null : (
        <Animated.View
          style={[
            styles.shine,
            { backgroundImage: dark ? SHINE_ON_DARK : SHINE_ON_LIGHT },
            {
              animationName: keyframes.shimmer,
              animationDuration: 1400,
              animationTimingFunction: 'linear',
              animationIterationCount: 'infinite',
            },
          ]}
        />
      )}
    </View>
  );
}

/** A few placeholder rows, for lists that are still loading. */
export function SkeletonRows({ count = 3 }: { count?: number }) {
  return (
    <View style={styles.rows} accessibilityRole="progressbar" accessibilityLabel="Loading">
      {Array.from({ length: count }, (_, index) => (
        <View key={index} style={styles.row}>
          <Skeleton width={44} height={44} rounded={radius.md} />
          <View style={styles.rowText}>
            <Skeleton width="70%" height={15} />
            <Skeleton width="45%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

// The band of light: clear, bright in the middle, clear. Not theme colours: it is light itself.
const SHINE_ON_LIGHT =
  'linear-gradient(90deg, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.7) 50%, rgba(255, 255, 255, 0) 100%)';
const SHINE_ON_DARK =
  'linear-gradient(90deg, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.10) 50%, rgba(255, 255, 255, 0) 100%)';

const styles = StyleSheet.create({
  skeleton: { overflow: 'hidden' },
  // Half as wide as the block; the animation carries it from before the left edge to past the
  // right one (distances are in its own widths).
  shine: { position: 'absolute', top: 0, bottom: 0, left: 0, width: '50%' },
  centre: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    minHeight: 240,
  },
  message: { textAlign: 'center', maxWidth: 420 },
  rows: { gap: spacing.lg, paddingVertical: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  rowText: { flex: 1, gap: spacing.sm },
});
