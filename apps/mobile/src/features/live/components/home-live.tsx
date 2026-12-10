import { liveOnHome, type LiveLesson } from '@mcc/shared';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { routes } from '@/lib/routes';
import { Reveal, spacing } from '@/ui';

import { LiveClassCard, LiveSoonRow } from './live-class-card';

/**
 * The live classes on Home, inside the greeting: every class that is on, then the next few
 * still to start. Nothing at all when there is none, which is most of the day.
 */
export function HomeLive({ lives, now }: { lives: readonly LiveLesson[]; now: number }) {
  const shown = liveOnHome(lives, now);
  if (shown.now.length === 0 && shown.soon.length === 0) return null;
  const open = (live: LiveLesson) => () =>
    router.push(routes.lesson(live.courseId, live.lessonId, live.parentKey ?? undefined));
  return (
    <View style={styles.list}>
      {shown.now.map((live, index) => (
        <Reveal key={live.lessonId} index={index}>
          <LiveClassCard live={live} onOpen={open(live)} />
        </Reveal>
      ))}
      {shown.soon.map((live, index) => (
        <Reveal key={live.lessonId} index={shown.now.length + index}>
          <LiveSoonRow live={live} now={now} onOpen={open(live)} />
        </Reveal>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
});
