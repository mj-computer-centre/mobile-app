import type { AdminTest, TestSeries } from '@mcc/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { routes } from '@/lib/routes';
import {
  AppText,
  Button,
  Divider,
  EmptyState,
  ErrorState,
  ListGroup,
  ListRow,
  SkeletonRows,
  spacing,
} from '@/ui';

import { ErrorNotice } from '../../shared/error-notice';
import { ReorderControls } from '../../shared/reorder-controls';
import { useAdminTests } from '../../tests/hooks';
import { useAdminTestSeries, useMoveTestSeries } from '../hooks';

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** "5 tests · Shown to students · 2 open now". */
function describe(series: TestSeries, tests: Map<string, AdminTest>, now: number): string {
  const open = series.testIds.filter((id) => {
    const test = tests.get(id);
    return test?.isPublished && Date.parse(test.startsAt) <= now && now < Date.parse(test.endsAt);
  }).length;
  return [
    plural(series.testIds.length, 'test'),
    series.isPublished ? 'Shown to students' : 'Draft',
    // Students see a draft series nowhere, so its open tests are not "open" in it yet.
    series.isPublished && open > 0 ? `${open} open now` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** The Series half of the Tests page: every series, drafts included, in the order students see. */
export function SeriesTab() {
  const series = useAdminTestSeries();
  const tests = useAdminTests();
  const move = useMoveTestSeries();
  // Read once when the tab opens, to say which tests are open now.
  const [now] = useState(() => Date.now());
  const list = series.data ?? [];
  const testsById = new Map((tests.data ?? []).map((test) => [test.id, test]));

  return (
    <View style={styles.tab}>
      <View style={styles.intro}>
        <AppText color="textMuted">
          A series is a set of tests students take one by one, such as ten practice tests before an
          exam. Each test keeps its own dates and can be in more than one series.
        </AppText>
        <Button
          label="New series"
          icon="plus"
          onPress={() => router.push(routes.admin.newTestSeries)}
        />
      </View>

      {series.isPending ? (
        <SkeletonRows count={3} />
      ) : series.isError ? (
        <ErrorState error={series.error} onRetry={() => void series.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState
          icon="format-list-numbered"
          title="No test series yet"
          message="Make a series, then add tests to it, or make new tests right inside it."
          action={{
            label: 'Make the first series',
            onPress: () => router.push(routes.admin.newTestSeries),
          }}
        />
      ) : (
        <View style={styles.list}>
          <ListGroup>
            {list.map((item, index) => (
              <View key={item.id}>
                {index > 0 ? <Divider /> : null}
                <ListRow
                  title={item.title}
                  subtitle={describe(item, testsById, now)}
                  accessibilityHint="Opens the series"
                  onPress={() => router.push(routes.admin.testSeries(item.id))}
                  trailing={
                    <ReorderControls
                      itemLabel={item.title}
                      index={index}
                      count={list.length}
                      disabled={move.isPending}
                      onMove={(from, to) => move.mutate({ list, from, to })}
                    />
                  }
                />
              </View>
            ))}
          </ListGroup>
          <AppText variant="caption" color="textMuted">
            Students see the series in this order. The arrows move one up or down.
          </AppText>
          <ErrorNotice error={move.error} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tab: { gap: spacing.xl },
  intro: { gap: spacing.md },
  list: { gap: spacing.md },
});
