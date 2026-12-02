import { seriesProgress, seriesTests, type MyTest, type TestSeries } from '@mcc/shared';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { routes } from '@/lib/routes';
import { AppText, EmptyState, ListGroup, MAX_CONTENT_WIDTH, spacing, useLayout } from '@/ui';

import { SeriesRow } from './series-row';

/** The centre's test series that hold a test the student can see, with how far they have got. */
export function SeriesList({
  series,
  tests,
  now,
  staff,
}: {
  series: TestSeries[];
  tests: MyTest[];
  /** The server's time, from useServerNow. */
  now: number;
  staff: boolean;
}) {
  const { isWide } = useLayout();
  const list = series
    .map((item) => ({ series: item, progress: seriesProgress(seriesTests(item, tests), now) }))
    .filter((item) => item.progress.total > 0);

  if (list.length === 0) {
    return (
      <EmptyState
        icon="format-list-numbered"
        title="No test series yet"
        message={
          staff
            ? 'Press “New series”, add tests to it, and switch on “Show to students”. It shows here once it holds a test students can see.'
            : 'When the centre puts tests together in a series, such as practice tests before an exam, it will appear here.'
        }
      />
    );
  }
  return (
    <View style={[styles.list, isWide && styles.single]}>
      <AppText color="textMuted">
        Sets of tests from the centre, taken one by one. Each test opens on its own date.
      </AppText>
      <ListGroup>
        {list.map(({ series: item, progress }) => (
          <SeriesRow
            key={item.id}
            title={item.title}
            progress={progress}
            onPress={() => router.push(routes.testSeries(item.id))}
          />
        ))}
      </ListGroup>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  single: { width: '100%', maxWidth: MAX_CONTENT_WIDTH },
});
