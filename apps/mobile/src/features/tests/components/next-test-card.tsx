import {
  formatWindow,
  groupTests,
  phaseLine,
  testPhase,
  type MyTest,
  type TestPhase,
} from '@mcc/shared';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, PulseDot, radius, spacing, useLayout, useTheme } from '@/ui';

import { CalendarLeaf } from './calendar-leaf';
import { testSize } from './test-row';

/**
 * The test a student should know about first: one they are taking, then one that is open, then
 * the next one coming, then a missed one they may still take.
 */
export function pickFeaturedTest(tests: readonly MyTest[], now: number): MyTest | null {
  const groups = groupTests(tests, now);
  return groups.now[0] ?? groups.upcoming[0] ?? groups.late[0] ?? null;
}

const actionLabel: Record<TestPhase, string> = {
  upcoming: 'See details',
  open: 'Open test',
  in_progress: 'Continue test',
  finished: 'See result',
  late_open: 'Open test',
  missed: 'See details',
};

/**
 * The featured test, as an admit card of glass on the stage: the day on a calendar leaf, the
 * name and timing, and the one action that fits where the test stands. A test that can be
 * taken now carries a small live light. It is drawn for a dark stage, so it sits inside one.
 */
export function NextTestCard({
  test,
  now,
  onOpen,
}: {
  test: MyTest;
  now: number;
  onOpen: () => void;
}) {
  const { colors } = useTheme();
  const { isWide } = useLayout();
  const phase = testPhase(test, now);
  const urgent = phase === 'open' || phase === 'in_progress' || phase === 'late_open';

  return (
    <View
      style={[
        styles.card,
        isWide && styles.cardWide,
        { backgroundColor: colors.heroRaised, borderColor: colors.heroEdge },
      ]}>
      <View style={styles.top}>
        <CalendarLeaf date={test.startsAt} onHero />
        <View style={styles.text}>
          <AppText variant="heading" color="onHero" numberOfLines={2}>
            {test.title}
          </AppText>
          <AppText variant="caption" color="onHeroMuted">
            {formatWindow(test.startsAt, test.endsAt)}
          </AppText>
          <AppText variant="caption" color="onHeroMuted">
            {testSize(test)}
          </AppText>
        </View>
      </View>

      {/* The tear line of an admit card. */}
      <View style={[styles.line, { borderColor: colors.heroEdge }]} />

      <View style={[styles.bottom, isWide && styles.bottomWide]}>
        <View style={styles.phase}>
          {urgent ? <PulseDot color="accent" /> : null}
          <AppText color="onHero" style={styles.phaseText}>
            {phaseLine(test, now)}
          </AppText>
        </View>
        <Button
          label={actionLabel[phase]}
          variant={urgent ? 'accent' : 'secondary'}
          iconAfter="arrow-right"
          onPress={onOpen}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, borderWidth: 1, overflow: 'hidden' },
  cardWide: { maxWidth: 560 },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, padding: spacing.lg },
  text: { flex: 1, gap: 2 },
  line: { marginHorizontal: spacing.lg, borderTopWidth: 1, borderStyle: 'dashed' },
  bottom: { padding: spacing.lg, gap: spacing.md },
  bottomWide: { flexDirection: 'row', alignItems: 'center' },
  phase: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  phaseText: { flex: 1 },
});
