import { toAppError } from '@mcc/shared';
import { router, Stack } from 'expo-router';
import { View } from 'react-native';

import { confirmAction, showMessage } from '@/lib/platform/confirm';
import { routes } from '@/lib/routes';
import { Button, EmptyState, ErrorState, LoadingState, Screen, spacing, SwitchRow } from '@/ui';

import { AdminSection } from '../shared/admin-section';
import { ErrorNotice } from '../shared/error-notice';
import { SeriesTestsEditor } from './components/series-tests-editor';
import { TestSeriesForm } from './components/test-series-form';
import {
  useAdminOneTestSeries,
  useDeleteTestSeries,
  useSetTestSeriesPublished,
  useUpdateTestSeries,
} from './hooks';

/** One test series: whether students see it, its name, and the tests it holds. */
export function TestSeriesEditorScreen({ seriesId }: { seriesId: string }) {
  const query = useAdminOneTestSeries(seriesId);
  const update = useUpdateTestSeries(seriesId);
  const publish = useSetTestSeriesPublished(seriesId);
  const remove = useDeleteTestSeries();

  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (query.series === undefined) return <LoadingState />;
  const series = query.series;
  if (series === null)
    return (
      <EmptyState
        icon="format-list-numbered"
        title="This series no longer exists"
        action={{
          label: 'All test series',
          onPress: () => router.replace(routes.admin.testSeriesList),
        }}
      />
    );

  const confirmDelete = async () => {
    const ok = await confirmAction({
      title: `Delete ${series.title}?`,
      message:
        'Only the series is deleted. Its tests stay under Tests, with their questions and everyone’s results.',
      confirmLabel: 'Delete series',
      destructive: true,
    });
    if (!ok) return;
    remove.mutate(seriesId, {
      onSuccess: () => router.replace(routes.admin.testSeriesList),
      onError: (error) => showMessage('Could not delete the series', toAppError(error).message),
    });
  };

  return (
    <Screen edges={[]} refreshing={query.isRefetching} onRefresh={() => void query.refetch()}>
      <Stack.Screen options={{ title: series.title }} />

      <AdminSection title="Students">
        <View style={{ gap: spacing.md }}>
          <SwitchRow
            label="Show to students"
            description={
              series.isPublished
                ? 'Students see this series in their Tests tab, with the tests in it that are shown to students. Visitors to the website see its name.'
                : 'A draft: only staff see it.'
            }
            value={series.isPublished}
            disabled={publish.isPending}
            onValueChange={(value) => publish.mutate(value)}
          />
          <ErrorNotice error={publish.error} />
        </View>
      </AdminSection>

      <AdminSection title="Details">
        <TestSeriesForm
          key={`${series.title}|${series.description}`}
          initialValues={{ title: series.title, description: series.description }}
          submitLabel="Save changes"
          emphasis="secondary"
          disableUntilChanged
          saving={update.isPending}
          error={update.error}
          onSubmit={(values, done) => update.mutate(values, { onSuccess: done })}
        />
      </AdminSection>

      <AdminSection
        title="Tests in this series"
        description="In the order students see them. Each test keeps its own dates, and can be in other series too."
        padded={false}>
        <SeriesTestsEditor series={series} />
      </AdminSection>

      <Button
        label="Delete series"
        icon="delete-outline"
        variant="danger"
        loading={remove.isPending}
        onPress={() => void confirmDelete()}
      />
    </Screen>
  );
}
