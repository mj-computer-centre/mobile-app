import type { AdminTest } from '@mcc/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { routes } from '@/lib/routes';
import {
  AppText,
  Button,
  EmptyState,
  ErrorState,
  ListGroup,
  SegmentedControl,
  SkeletonRows,
  spacing,
} from '@/ui';

import { useAdminTestSeries } from '../../test-series/hooks';
import { useAdminTests } from '../hooks';
import { AdminTestRow } from './admin-test-row';

type Filter = 'current' | 'past' | 'drafts';

const EMPTY: Record<Filter, string> = {
  current:
    'No test is running or planned for students. Tests you are still preparing are under Drafts.',
  past: 'No test has ended yet.',
  drafts: 'No drafts. A new test is a draft until you switch on “Show to students”.',
};

/** The Tests half of the Tests page: every test, by what is happening to it. */
export function TestsTab() {
  const tests = useAdminTests();
  const series = useAdminTestSeries();
  const [filter, setFilter] = useState<Filter>('current');
  // Read once when the tab opens: enough to sort tests into Current and Past, and it keeps the
  // clock out of rendering.
  const [now] = useState(() => Date.now());

  const all = tests.data ?? [];
  const ended = (test: AdminTest) => Date.parse(test.endsAt) <= now;
  const soonestFirst = (a: AdminTest, b: AdminTest) =>
    Date.parse(a.startsAt) - Date.parse(b.startsAt);
  const lists: Record<Filter, AdminTest[]> = {
    // Soonest first: the next test to run is the one staff are getting ready.
    current: all.filter((test) => test.isPublished && !ended(test)).sort(soonestFirst),
    // The list arrives newest first, which is the order to look back in.
    past: all.filter((test) => test.isPublished && ended(test)),
    drafts: all.filter((test) => !test.isPublished).sort(soonestFirst),
  };
  const shown = lists[filter];

  // Which series each test is in, for the line on its row.
  const seriesOf = new Map<string, string[]>();
  for (const item of series.data ?? []) {
    for (const testId of item.testIds) {
      seriesOf.set(testId, [...(seriesOf.get(testId) ?? []), item.title]);
    }
  }

  return (
    <View style={styles.tab}>
      <View style={styles.intro}>
        <AppText color="textMuted">
          Single tests students take on a timer. Open one to change its questions and dates, or to
          see who took it.
        </AppText>
        <Button label="New test" icon="plus" onPress={() => router.push(routes.admin.newTest)} />
      </View>

      {tests.isPending ? (
        <SkeletonRows count={4} />
      ) : tests.isError ? (
        <ErrorState error={tests.error} onRetry={() => void tests.refetch()} />
      ) : all.length === 0 ? (
        <EmptyState
          icon="clipboard-text-clock-outline"
          title="No tests yet"
          message="Create a test, add its questions, and choose when students can take it."
          action={{
            label: 'Create the first test',
            onPress: () => router.push(routes.admin.newTest),
          }}
        />
      ) : (
        <View style={styles.list}>
          <SegmentedControl
            accessibilityLabel="Which tests to show"
            segments={[
              { value: 'current', label: `Current ${lists.current.length}` },
              { value: 'past', label: `Past ${lists.past.length}` },
              { value: 'drafts', label: `Drafts ${lists.drafts.length}` },
            ]}
            value={filter}
            onChange={setFilter}
          />
          {shown.length === 0 ? (
            <AppText color="textMuted">{EMPTY[filter]}</AppText>
          ) : (
            <ListGroup>
              {shown.map((test) => (
                <AdminTestRow
                  key={test.id}
                  test={test}
                  now={now}
                  seriesTitles={seriesOf.get(test.id)}
                  onOpen={() => router.push(routes.admin.test(test.id))}
                  onOpenResults={() => router.push(routes.admin.testResults(test.id))}
                />
              ))}
            </ListGroup>
          )}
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
