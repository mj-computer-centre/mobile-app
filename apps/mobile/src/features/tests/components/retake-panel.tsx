import {
  canRetake,
  formatDateTime,
  scorePercent,
  toAppError,
  type AttemptSummary,
  type MyTest,
} from '@mcc/shared';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, IconChip, spacing } from '@/ui';

/**
 * Under a result: which attempt this was and the best score, and, while the test is open and
 * allows it, "Take it again". Nothing when the test allows one attempt and it was the only one.
 */
export function RetakePanel({
  test,
  summary,
  now,
  retaking,
  retakeError,
  onRetake,
}: {
  test: MyTest;
  summary: AttemptSummary;
  /** The server's time, from useServerNow. */
  now: number;
  retaking: boolean;
  retakeError: unknown;
  onRetake: () => void;
}) {
  const open = canRetake(test, now);
  const best = summary.bestScore ?? test.bestScore;
  if (!open && summary.attemptCount <= 1) return null;

  return (
    <Card>
      <View style={styles.row}>
        <IconChip name="restart" tone={open ? 'accent' : 'neutral'} />
        <View style={styles.text}>
          {summary.attemptCount > 1 ? (
            <>
              <AppText variant="subheading">
                Attempt {summary.attemptNumber} of {summary.attemptCount}
              </AppText>
              {best !== null ? (
                <AppText color="textMuted">
                  Your best score: {best} / {test.totalMarks} ({scorePercent(best, test.totalMarks)}
                  %). The best attempt is the one that counts.
                </AppText>
              ) : null}
            </>
          ) : (
            <AppText variant="subheading">You can take this test again</AppText>
          )}
          {open ? (
            <AppText color="textMuted">
              Take it as many times as you like until {formatDateTime(test.endsAt)}. A lower score
              never replaces your best.
            </AppText>
          ) : null}
        </View>
      </View>
      {open ? (
        <View style={styles.action}>
          <Button
            label="Take it again"
            icon="restart"
            variant="accent"
            loading={retaking}
            onPress={onRetake}
          />
          {retakeError ? (
            <AppText color="danger" accessibilityLiveRegion="polite">
              {toAppError(retakeError).message}
            </AppText>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  text: { flex: 1, gap: spacing.xs },
  action: { marginTop: spacing.lg, gap: spacing.sm },
});
