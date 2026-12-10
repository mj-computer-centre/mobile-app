import { MAX_STARS, myStarsLine, ratingLine, toAppError } from '@mcc/shared';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon, spacing, useTheme } from '@/ui';

import { useRateVideo, useVideoRating } from '../hooks';

const STARS = Array.from({ length: MAX_STARS }, (_, index) => index + 1);

/**
 * Five stars under a video: press one to say how good the class was, press another to change
 * it. Beside them, what everyone thinks: the average and how many gave stars. Who gave what is
 * shown to nobody, the centre included.
 */
export function VideoRating({ lessonId }: { lessonId: string }) {
  const { colors } = useTheme();
  const rating = useVideoRating(lessonId);
  const rate = useRateVideo(lessonId);
  const mine = rating.data?.mine ?? null;
  const everyone = rating.data ? ratingLine(rating.data) : '';
  // Until the stars have loaded there is nothing to change, and nothing to put back on failure.
  const ready = rating.data !== undefined;

  return (
    <View style={styles.block}>
      <View style={styles.row}>
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel="Rate this video"
          style={styles.stars}>
          {STARS.map((star) => {
            const lit = mine !== null && star <= mine;
            return (
              <Pressable
                key={star}
                accessibilityRole="radio"
                accessibilityLabel={`${star} star${star === 1 ? '' : 's'}`}
                accessibilityState={{ checked: mine === star, disabled: !ready }}
                disabled={!ready}
                hitSlop={4}
                onPress={() => {
                  if (star !== mine) rate.mutate(star);
                }}
                android_ripple={{ color: colors.surfaceMuted, borderless: true, radius: 22 }}
                style={({ pressed }) => [styles.star, pressed && styles.pressed]}>
                <Icon
                  name={lit ? 'star' : 'star-outline'}
                  size={30}
                  color={lit ? 'accent' : 'textFaint'}
                />
              </Pressable>
            );
          })}
        </View>
        {everyone ? (
          <View style={styles.everyone}>
            <Icon name="star" size={15} color="accent" />
            <AppText variant="caption" color="textMuted">
              {everyone}
            </AppText>
          </View>
        ) : null}
      </View>
      <AppText variant="caption" color={rate.isError ? 'danger' : 'textMuted'}>
        {rate.isError
          ? `Your stars were not saved. ${toAppError(rate.error).message}`
          : mine !== null
            ? myStarsLine(mine)
            : 'How was this class? Press a star: five is the best.'}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.md },
  stars: { flexDirection: 'row', marginLeft: -spacing.xs },
  star: { padding: spacing.xs, minWidth: 40, minHeight: 40, alignItems: 'center' },
  pressed: { opacity: 0.6 },
  everyone: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
