import { router } from 'expo-router';
import { View } from 'react-native';

import { routes } from '@/lib/routes';
import {
  AppText,
  Button,
  Divider,
  EmptyState,
  ErrorState,
  ListGroup,
  ListRow,
  Screen,
  SkeletonRows,
  spacing,
} from '@/ui';

import { ErrorNotice } from '../shared/error-notice';
import { ReorderControls } from '../shared/reorder-controls';
import { useAdminTestSeries, useMoveTestSeries } from './hooks';

/** Every test series, drafts included, in the order students see them. */
export function TestSeriesListScreen() {
  const series = useAdminTestSeries();
  const move = useMoveTestSeries();
  const list = series.data ?? [];

  return (
    <Screen edges={[]} refreshing={series.isRefetching} onRefresh={() => void series.refetch()}>
      <View style={{ gap: spacing.md }}>
        <AppText color="textMuted">
          A series is a set of tests students take one by one, such as ten practice tests before an
          exam. Each test keeps its own dates and can be in more than one series. Tests not in any
          series still show on their own.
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
          message="Make a series, then add tests you have made under Tests."
          action={{
            label: 'Make the first series',
            onPress: () => router.push(routes.admin.newTestSeries),
          }}
        />
      ) : (
        <View style={{ gap: spacing.md }}>
          <ListGroup>
            {list.map((item, index) => (
              <View key={item.id}>
                {index > 0 ? <Divider /> : null}
                <ListRow
                  title={item.title}
                  subtitle={`${item.testIds.length} test${item.testIds.length === 1 ? '' : 's'} · ${item.isPublished ? 'Shown to students' : 'Draft'}`}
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
          <ErrorNotice error={move.error} />
        </View>
      )}
    </Screen>
  );
}
