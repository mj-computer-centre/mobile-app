import { seriesTests } from '@mcc/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { StaffActions, useStaffRole } from '@/features/auth';
import { routes } from '@/lib/routes';
import {
  AppText,
  Button,
  ErrorState,
  MAX_CONTENT_WIDTH,
  PageTabs,
  Screen,
  SkeletonRows,
  spacing,
  useLayout,
  type PageTab,
} from '@/ui';

import { SeriesList } from '../components/series-list';
import { TestGroups } from '../components/test-groups';
import { useMyTests, useServerNow, useTestSeries } from '../hooks';

export type TestsTab = 'tests' | 'series';

/**
 * The Tests tab, in two tabs of its own: every test the centre has published, and the centre's
 * test series. A test in a series is listed under Tests as well. The tab is kept in the address
 * (?tab=series), so a refresh and the back button land on the same one.
 */
export function TestsScreen({ tab: initialTab = 'tests' }: { tab?: TestsTab }) {
  const tests = useMyTests();
  const series = useTestSeries();
  const staff = useStaffRole() !== null;
  const { isWide } = useLayout();
  const now = useServerNow(tests.data?.clockOffsetMs ?? 0);
  const [tab, setTab] = useState<TestsTab>(initialTab);

  // A series counts once it holds a test the student can see.
  const shownSeries =
    tests.data && series.data
      ? series.data.filter((item) => seriesTests(item, tests.data.tests).length > 0).length
      : undefined;
  const tabs: PageTab<TestsTab>[] = [
    {
      value: 'tests',
      label: 'Tests',
      icon: 'clipboard-text-clock-outline',
      count: tests.data?.tests.length,
    },
    { value: 'series', label: 'Series', icon: 'format-list-numbered', count: shownSeries },
  ];

  return (
    <Screen
      edges={[]}
      width="wide"
      refreshing={tests.isRefetching || series.isRefetching}
      onRefresh={() => {
        void tests.refetch();
        void series.refetch();
      }}>
      {isWide ? (
        <View style={styles.heading}>
          <AppText variant="title" accessibilityRole="header">
            Tests
          </AppText>
          <AppText color="textMuted">
            Timed tests from the centre, on their own or in a series. Your score comes as soon as
            you submit.
          </AppText>
        </View>
      ) : null}

      <StaffActions note="Students do not see this box. Drafts, questions, series and results are under “Manage tests”.">
        <Button
          label="New test"
          icon="plus"
          compact
          onPress={() => router.push(routes.admin.newTest)}
        />
        <Button
          label="New series"
          icon="format-list-numbered"
          variant="secondary"
          compact
          onPress={() => router.push(routes.admin.newTestSeries)}
        />
        <Button
          label="Manage tests"
          icon="clipboard-edit-outline"
          variant="secondary"
          compact
          onPress={() =>
            router.push(tab === 'series' ? routes.admin.testSeriesList : routes.admin.tests)
          }
        />
      </StaffActions>

      <View style={isWide && styles.single}>
        <PageTabs
          accessibilityLabel="Tests or test series"
          tabs={tabs}
          value={tab}
          onChange={(next) => {
            setTab(next);
            router.setParams({ tab: next });
          }}
        />
      </View>

      {!tests.data ? (
        tests.isError ? (
          <ErrorState error={tests.error} onRetry={() => void tests.refetch()} />
        ) : (
          <SkeletonRows count={4} />
        )
      ) : tab === 'tests' ? (
        <TestGroups tests={tests.data.tests} now={now} staff={staff} />
      ) : series.isError ? (
        <ErrorState error={series.error} onRetry={() => void series.refetch()} />
      ) : !series.data ? (
        <SkeletonRows count={2} />
      ) : (
        <SeriesList series={series.data} tests={tests.data.tests} now={now} staff={staff} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.xs },
  // The tabs sit over one column of rows, not across a whole desktop.
  single: { width: '100%', maxWidth: MAX_CONTENT_WIDTH },
});
