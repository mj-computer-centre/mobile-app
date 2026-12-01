import {
  CLOSED_TEST_DAYS,
  CLOSED_TEST_TESTERS,
  formatDay,
  formatWatchTime,
  type ClosedTestProgress,
} from '@mcc/shared';
import { StyleSheet, View } from 'react-native';

import { AppText, Badge, Card, IconChip, ProgressBar, spacing, Stat, useLayout } from '@/ui';

import { ActivityLegend } from './activity-strip';
import { DailyChart } from './daily-chart';

export interface TodayFigures {
  seenToday: number;
  studiedToday: number;
  seenThisWeek: number;
  secondsToday: number;
}

/**
 * The top of the Students page: where Google Play's closed test stands, today's figures, and
 * who was seen on each of the last 14 days.
 */
export function StudentsOverview({
  test,
  today,
  counts,
}: {
  test: ClosedTestProgress;
  today: TodayFigures;
  counts: readonly { day: string; active: number; studied: number }[];
}) {
  const { isWide } = useLayout();
  const figures = [
    { label: 'Seen today', value: today.seenToday },
    { label: 'Studied today', value: today.studiedToday },
    { label: 'Seen in the last 7 days', value: today.seenThisWeek },
    { label: 'Watched today', value: formatWatchTime(today.secondsToday) },
  ];
  return (
    <View style={styles.overview}>
      <Card style={styles.figures}>
        {figures.map((figure) => (
          <Stat
            key={figure.label}
            value={figure.value}
            label={figure.label}
            size="md"
            style={isWide ? styles.figureWide : styles.figure}
          />
        ))}
      </Card>
      <View style={[styles.pair, isWide && styles.pairWide]}>
        <ClosedTestCard test={test} />
        <Card style={[styles.card, isWide && styles.grow]}>
          <View style={styles.cardHead}>
            <AppText variant="heading" accessibilityRole="header">
              Students seen each day
            </AppText>
            <AppText variant="caption" color="textMuted">
              The last 14 days. A student counts on a day they opened the app or the website.
            </AppText>
          </View>
          <DailyChart counts={counts} />
          <ActivityLegend />
        </Card>
      </View>
    </View>
  );
}

function ClosedTestCard({ test }: { test: ClosedTestProgress }) {
  const { isWide } = useLayout();
  const reached = test.reachedOn !== null;
  const status = test.done
    ? { label: '14 days done', tone: 'success' as const }
    : reached
      ? { label: `Day ${test.dayNumber ?? 1} of ${CLOSED_TEST_DAYS}`, tone: 'primary' as const }
      : { label: 'Needs more testers', tone: 'warning' as const };
  const daysShare = reached
    ? Math.min((test.dayNumber ?? 0) / CLOSED_TEST_DAYS, 1)
    : test.testers / CLOSED_TEST_TESTERS;
  return (
    <Card style={[styles.card, isWide && styles.testWide]}>
      <View style={styles.testHead}>
        <IconChip name="google-play" size={40} />
        <View style={styles.grow}>
          <AppText variant="heading" accessibilityRole="header">
            Closed test
          </AppText>
          <AppText variant="caption" color="textMuted">
            {`Google Play: ${CLOSED_TEST_TESTERS} testers for ${CLOSED_TEST_DAYS} days, then apply for production`}
          </AppText>
        </View>
        <Badge label={status.label} tone={status.tone} />
      </View>
      <View style={styles.line}>
        <AppText variant="bodyStrong">
          {`${test.testers} of ${CLOSED_TEST_TESTERS} testers signed in`}
        </AppText>
        <ProgressBar
          value={Math.min(test.testers / CLOSED_TEST_TESTERS, 1)}
          height={6}
          color={reached ? 'success' : 'primary'}
        />
      </View>
      {reached && test.reachedOn && test.endsOn ? (
        <View style={styles.line}>
          <AppText variant="bodyStrong">
            {test.done
              ? `The 14 days ended on ${formatDay(test.endsOn)}`
              : `Day ${test.dayNumber ?? 1} of ${CLOSED_TEST_DAYS}: apply on ${formatDay(test.endsOn)}`}
          </AppText>
          <ProgressBar value={daysShare} height={6} color={test.done ? 'success' : 'primary'} />
          <AppText variant="caption" color="textMuted">
            {test.done
              ? 'Open Play Console → Dashboard → Apply for production.'
              : `Counted from ${formatDay(test.reachedOn)}, when the ${CLOSED_TEST_TESTERS}th tester signed in. Keep testers opted in until then.`}
          </AppText>
        </View>
      ) : (
        <AppText variant="caption" color="textMuted">
          {`${CLOSED_TEST_TESTERS - test.testers} more needed. Ask them to accept the invitation link on the Play Store, install the app and sign in.`}
        </AppText>
      )}
      <AppText variant="caption" color="textFaint">
        Counts students who signed in. Google counts testers who accepted the Play Store invitation;
        its own count is on Play Console’s Dashboard. Delete Google’s robot test accounts (foreign
        names, made-up towns) so they are not counted here.
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  overview: { gap: spacing.lg },
  figures: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.lg },
  figure: { width: '50%', paddingRight: spacing.md },
  figureWide: { flex: 1, paddingRight: spacing.md },
  pair: { gap: spacing.lg },
  pairWide: { flexDirection: 'row', alignItems: 'stretch' },
  card: { gap: spacing.lg },
  testWide: { flex: 1, minWidth: 0 },
  grow: { flex: 1, minWidth: 0 },
  cardHead: { gap: 2 },
  testHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  line: { gap: spacing.xs },
});
