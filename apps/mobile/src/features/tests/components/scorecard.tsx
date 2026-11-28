import { formatTimeTaken, scorePercent, testOutcome, type AttemptSummary } from '@mcc/shared';
import { useIsFocused } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText, Badge, ProgressBar, radius, spacing, Stage, Stat, useCountUp } from '@/ui';

import { KeyBurst } from './key-burst';

/**
 * The result of a finished attempt, on the stage: the score counting up to its value, whether
 * it passed, and how the answers fell. Shown to the student after their test and to staff
 * looking at one student's attempt. `celebrate` adds a burst of keys when the test was passed:
 * for the student's own result, not for staff reading someone else's.
 */
export function Scorecard({
  summary,
  passPercent,
  celebrate = false,
}: {
  summary: AttemptSummary;
  passPercent: number | null;
  celebrate?: boolean;
}) {
  const inFront = useIsFocused();
  const score = summary.score ?? 0;
  const counted = useCountUp(score);
  const correct = summary.correctCount ?? 0;
  const percent = scorePercent(score, summary.totalMarks);
  const outcome = testOutcome(score, summary.totalMarks, passPercent);
  const wrong = Math.max(0, summary.answeredCount - correct);
  const skipped = Math.max(0, summary.questionCount - summary.answeredCount);

  return (
    <Stage paused={!inFront} style={styles.card}>
      {celebrate && outcome === 'passed' ? <KeyBurst /> : null}
      <View style={styles.top}>
        <View
          style={styles.score}
          accessible
          accessibilityLabel={`${score} out of ${summary.totalMarks} marks, ${percent} percent`}>
          <AppText variant="numeral" color="onHero" style={styles.scoreValue}>
            {counted}
          </AppText>
          <AppText variant="heading" color="onHeroMuted">
            / {summary.totalMarks}
          </AppText>
        </View>
        <View style={styles.badges}>
          {outcome ? (
            <Badge
              label={outcome === 'passed' ? 'Passed' : 'Not passed'}
              tone={outcome === 'passed' ? 'success' : 'danger'}
              icon={outcome === 'passed' ? 'check-decagram' : 'close-octagon-outline'}
            />
          ) : null}
          {summary.isLate ? <Badge label="Taken late" tone="warning" icon="history" /> : null}
        </View>
      </View>

      <View style={styles.bar}>
        <ProgressBar
          value={percent / 100}
          color="accent"
          track="heroRaised"
          height={10}
          accessibilityLabel={`${percent} percent`}
        />
        <AppText variant="caption" color="onHeroMuted">
          {percent}%{passPercent !== null ? ` · pass mark ${passPercent}%` : ''}
        </AppText>
      </View>

      <View style={styles.stats}>
        <Stat value={correct} label="correct" color="onHero" labelColor="onHeroMuted" />
        <Stat value={wrong} label="wrong" color="onHero" labelColor="onHeroMuted" />
        <Stat value={skipped} label="not answered" color="onHero" labelColor="onHeroMuted" />
        {summary.rank !== null && summary.rankOutOf !== null ? (
          <Stat
            value={summary.rank}
            label={`rank of ${summary.rankOutOf}`}
            color="onHero"
            labelColor="onHeroMuted"
          />
        ) : null}
      </View>
      <AppText variant="caption" color="onHeroMuted">
        Time taken: {formatTimeTaken(summary.timeTakenSeconds)}
      </AppText>
    </Stage>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, padding: spacing.xl, gap: spacing.lg },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  score: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  scoreValue: { fontSize: 56, lineHeight: 60 },
  badges: { alignItems: 'flex-end', gap: spacing.xs },
  bar: { gap: spacing.xs },
  stats: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.xl, rowGap: spacing.md },
});
