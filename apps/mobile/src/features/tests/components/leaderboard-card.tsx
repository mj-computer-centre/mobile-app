import { formatTimeTaken, ordinal, type Leaderboard, type LeaderboardEntry } from '@mcc/shared';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Badge,
  Divider,
  ErrorState,
  ListGroup,
  PlaceMedal,
  SectionHeader,
  SkeletonRows,
  spacing,
  useTheme,
} from '@/ui';

/**
 * The leaderboard of a test or a series: the top 10 with medals for the first three, and the
 * student's own place below when it is lower. Live while the test is open ("So far"), final once
 * it has closed.
 */
export function LeaderboardCard({
  board,
  error,
  onRetry,
  kind,
  testCount,
}: {
  /** Undefined while loading. */
  board: Leaderboard | undefined;
  error: unknown;
  onRetry: () => void;
  kind: 'test' | 'series';
  /** Series only: how many tests the series holds. */
  testCount?: number;
}) {
  const description =
    kind === 'test'
      ? 'Each student’s best score, taken in time. On equal scores, the faster one goes first.'
      : 'Each student’s best scores in the series’ tests, added up.';

  return (
    <View style={styles.section}>
      <SectionHeader
        title="Leaderboard"
        description={
          board && board.rankedCount > 0
            ? `${description} ${board.rankedCount} student${board.rankedCount === 1 ? '' : 's'}.`
            : description
        }
      />
      {board === undefined ? (
        error ? (
          <ErrorState error={error} onRetry={onRetry} />
        ) : (
          <SkeletonRows count={3} />
        )
      ) : board.top.length === 0 ? (
        <AppText color="textMuted">
          {kind === 'test'
            ? 'Nobody has finished this test yet. The leaderboard starts with the first student to finish.'
            : 'Nobody has finished a test of this series yet.'}
        </AppText>
      ) : (
        <>
          <View style={styles.status}>
            <Badge
              label={board.isFinal ? 'Final' : 'So far'}
              tone={board.isFinal ? 'primary' : 'accent'}
              icon={board.isFinal ? 'flag-checkered' : 'timer-sand'}
            />
            {!board.isFinal ? (
              <AppText variant="caption" color="textMuted">
                Places can change until {kind === 'test' ? 'the test closes' : 'its tests close'}.
              </AppText>
            ) : null}
          </View>
          <ListGroup>
            {board.top.map((entry, index) => (
              <View key={`${entry.place}-${index}`}>
                {index > 0 ? <Divider /> : null}
                <LeaderboardRow entry={entry} board={board} testCount={testCount} />
              </View>
            ))}
            {board.me ? (
              <>
                <View style={styles.gap}>
                  <AppText color="textFaint">⋯</AppText>
                </View>
                <LeaderboardRow entry={board.me} board={board} testCount={testCount} />
              </>
            ) : null}
          </ListGroup>
          {board.me ? (
            <AppText variant="caption" color="textMuted">
              You are {ordinal(board.me.place)} of {board.rankedCount}.
            </AppText>
          ) : null}
        </>
      )}
    </View>
  );
}

function LeaderboardRow({
  entry,
  board,
  testCount,
}: {
  entry: LeaderboardEntry;
  board: Leaderboard;
  testCount: number | undefined;
}) {
  const { colors } = useTheme();
  const detail =
    entry.testsDone !== null
      ? `${entry.testsDone}${testCount ? ` of ${testCount}` : ''} test${(testCount ?? entry.testsDone) === 1 ? '' : 's'} · ${formatTimeTaken(entry.timeTakenSeconds)}`
      : formatTimeTaken(entry.timeTakenSeconds);

  return (
    <View
      accessible
      accessibilityLabel={`${ordinal(entry.place)}. ${entry.name}${entry.isMe ? ', you' : ''}. ${entry.score} out of ${board.totalMarks}. ${detail}`}
      style={[styles.row, entry.isMe && { backgroundColor: colors.primarySoft }]}>
      <PlaceMedal place={entry.place} />
      <View style={styles.text}>
        <View style={styles.nameLine}>
          <AppText variant="bodyStrong" numberOfLines={1} style={styles.name}>
            {entry.name}
          </AppText>
          {entry.isMe ? <Badge label="You" tone="primary" /> : null}
        </View>
        <AppText variant="caption" color="textMuted" numberOfLines={1}>
          {detail}
        </AppText>
      </View>
      <View style={styles.score}>
        <AppText variant="subheading">{entry.score}</AppText>
        <AppText variant="caption" color="textMuted">
          / {board.totalMarks}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  status: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  text: { flex: 1, gap: 2, minWidth: 0 },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flexShrink: 1 },
  score: { flexDirection: 'row', alignItems: 'baseline', gap: 2 },
  gap: { alignItems: 'center', paddingVertical: spacing.xs },
});
