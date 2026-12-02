import { scorePercent, seriesProgress, seriesTests } from '@mcc/shared';
import { router, Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { routes } from '@/lib/routes';
import {
  AppText,
  Card,
  EmptyState,
  ErrorState,
  ListGroup,
  ProgressBar,
  Screen,
  SectionHeader,
  SkeletonRows,
  spacing,
  Stat,
} from '@/ui';

import { LeaderboardCard } from '../components/leaderboard-card';
import { seriesDoneLine } from '../components/series-row';
import { TestRow } from '../components/test-row';
import { useMyTests, useSeriesLeaderboard, useServerNow, useTestSeries } from '../hooks';

/**
 * One test series: its tests in the centre's order, and how far the student has got. Each test
 * opens on its own dates and is taken from its own page, exactly as from the Tests tab.
 */
export function TestSeriesScreen({ seriesId }: { seriesId: string }) {
  const tests = useMyTests();
  const series = useTestSeries();
  const leaderboard = useSeriesLeaderboard(seriesId);
  const now = useServerNow(tests.data?.clockOffsetMs ?? 0);
  const refetch = () => {
    void tests.refetch();
    void series.refetch();
    void leaderboard.refetch();
  };

  if (tests.isError || series.isError)
    return <ErrorState error={tests.error ?? series.error} onRetry={refetch} />;
  if (!tests.data || !series.data)
    return (
      <Screen edges={[]}>
        <SkeletonRows count={1} />
        <SkeletonRows count={5} />
      </Screen>
    );

  const item = series.data.find((entry) => entry.id === seriesId);
  const list = item ? seriesTests(item, tests.data.tests) : [];
  if (!item || list.length === 0)
    return (
      <EmptyState
        icon="format-list-numbered"
        title="This series is not available"
        message="The centre may have taken it down. Its tests are still under Tests."
        action={{ label: 'All test series', onPress: () => router.replace(routes.testSeriesTab) }}
      />
    );

  const progress = seriesProgress(list, now);

  return (
    <Screen edges={[]} refreshing={tests.isRefetching} onRefresh={refetch}>
      <Stack.Screen options={{ title: item.title }} />
      <View style={styles.heading}>
        <AppText variant="title" accessibilityRole="header">
          {item.title}
        </AppText>
        {item.description ? <AppText color="textMuted">{item.description}</AppText> : null}
      </View>

      <Card>
        <View style={styles.stats}>
          <Stat value={`${progress.done} / ${progress.total}`} label="Tests done" />
          {progress.outOf > 0 ? (
            <Stat
              value={`${scorePercent(progress.score, progress.outOf)}%`}
              label={`${progress.score} of ${progress.outOf} marks`}
            />
          ) : null}
          {progress.openNow > 0 ? (
            <Stat value={progress.openNow} label="Open now" color="success" />
          ) : null}
        </View>
        <ProgressBar
          value={progress.total > 0 ? progress.done / progress.total : 0}
          accessibilityLabel={seriesDoneLine(progress)}
        />
      </Card>

      <View style={styles.section}>
        <SectionHeader
          title="Tests in this series"
          description="In the centre’s order. Each one opens on its own dates."
        />
        <ListGroup>
          {list.map((test) => (
            <TestRow
              key={test.id}
              test={test}
              now={now}
              onPress={() => router.push(routes.test(test.id))}
            />
          ))}
        </ListGroup>
      </View>

      <LeaderboardCard
        kind="series"
        board={leaderboard.data}
        error={leaderboard.error}
        onRetry={() => void leaderboard.refetch()}
        testCount={list.length}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.xs },
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xl,
    marginBottom: spacing.lg,
  },
  section: { gap: spacing.md },
});
