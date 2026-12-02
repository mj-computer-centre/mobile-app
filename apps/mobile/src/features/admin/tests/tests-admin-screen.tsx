import { router } from 'expo-router';
import { useState } from 'react';

import { PageTabs, Screen, type PageTab } from '@/ui';

import { SeriesTab } from '../test-series/components/series-tab';
import { useAdminTestSeries } from '../test-series/hooks';
import { TestsTab } from './components/tests-tab';
import { useAdminTests } from './hooks';

export type TestsPageTab = 'tests' | 'series';

/**
 * Everything about tests for staff, in two tabs: single tests, and test series. Each tab has
 * its own "New" button. The tab is kept in the address (?tab=series), so Admin → Test series,
 * a refresh and the back button all land on the right one.
 */
export function TestsAdminScreen({ tab: initialTab = 'tests' }: { tab?: TestsPageTab }) {
  const tests = useAdminTests();
  const series = useAdminTestSeries();
  const [tab, setTab] = useState<TestsPageTab>(initialTab);

  const tabs: PageTab<TestsPageTab>[] = [
    {
      value: 'tests',
      label: 'Tests',
      icon: 'clipboard-text-clock-outline',
      count: tests.data?.length,
    },
    { value: 'series', label: 'Series', icon: 'format-list-numbered', count: series.data?.length },
  ];

  return (
    <Screen
      edges={[]}
      refreshing={tests.isRefetching || series.isRefetching}
      onRefresh={() => {
        void tests.refetch();
        void series.refetch();
      }}>
      <PageTabs
        accessibilityLabel="Tests or test series"
        tabs={tabs}
        value={tab}
        onChange={(next) => {
          setTab(next);
          router.setParams({ tab: next });
        }}
      />
      {tab === 'tests' ? <TestsTab /> : <SeriesTab />}
    </Screen>
  );
}
