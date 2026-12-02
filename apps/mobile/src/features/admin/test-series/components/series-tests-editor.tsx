import { formatDateTime, formatWindow, moveItem, toAppError, type TestSeries } from '@mcc/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { confirmAction } from '@/lib/platform/confirm';
import { routes } from '@/lib/routes';
import { AppText, Button, Divider, ListRow, SkeletonRows, spacing } from '@/ui';

import { PickFromListModal } from '../../shared/pick-from-list-modal';
import { ReorderControls } from '../../shared/reorder-controls';
import { useAdminTests } from '../../tests/hooks';
import { useSeriesTestActions } from '../hooks';

/**
 * The tests in one series, in the order students see them: add tests made under Tests, reorder,
 * take out. Taking a test out of a series keeps the test, its questions and its results.
 */
export function SeriesTestsEditor({ series }: { series: TestSeries }) {
  const tests = useAdminTests();
  const { add, remove, reorder } = useSeriesTestActions();
  const [picking, setPicking] = useState(false);
  const busy = add.isPending || remove.isPending || reorder.isPending;
  const error = add.error ?? remove.error ?? reorder.error;

  if (!tests.data)
    return (
      <View style={styles.padded}>
        <SkeletonRows />
      </View>
    );

  const byId = new Map(tests.data.map((test) => [test.id, test]));
  const rows = series.testIds.flatMap((id) => {
    const test = byId.get(id);
    return test ? [test] : [];
  });
  const ids = rows.map((test) => test.id);

  const confirmRemove = async (title: string, testId: string) => {
    const ok = await confirmAction({
      title: `Take ${title} out of this series?`,
      message: 'The test itself stays, with its questions and everyone’s results.',
      confirmLabel: 'Take out',
    });
    if (ok) remove.mutate({ seriesId: series.id, testId });
  };

  return (
    <View>
      {rows.length === 0 ? (
        <AppText color="textMuted" style={styles.padded}>
          No tests in this series yet. Make a new one here, or add tests you made before; each keeps
          its own dates.
        </AppText>
      ) : (
        rows.map((test, index) => (
          <View key={test.id}>
            {index > 0 ? <Divider /> : null}
            <ListRow
              title={`${index + 1}. ${test.title}`}
              subtitle={`${formatWindow(test.startsAt, test.endsAt)}${test.isPublished ? '' : ' · Draft, students do not see it yet'}`}
              accessibilityHint="Opens the test"
              onPress={() => router.push(routes.admin.test(test.id))}
              trailing={
                <ReorderControls
                  itemLabel={test.title}
                  index={index}
                  count={rows.length}
                  disabled={busy}
                  onMove={(from, to) =>
                    reorder.mutate({ seriesId: series.id, testIds: moveItem(ids, from, to) })
                  }
                  onRemove={() => void confirmRemove(test.title, test.id)}
                  removeLabel="Take out"
                />
              }
            />
          </View>
        ))
      )}

      {rows.length > 0 ? <Divider inset={0} /> : null}
      <View style={[styles.padded, styles.actions]}>
        <Button
          label="Make a new test in this series"
          icon="plus"
          onPress={() => router.push(routes.admin.newTestIn(series.id))}
        />
        <Button
          label="Add a test you made before"
          icon="playlist-plus"
          variant="secondary"
          loading={add.isPending}
          onPress={() => setPicking(true)}
        />
        {error ? (
          <AppText color="danger" accessibilityLiveRegion="polite">
            {toAppError(error).message}
          </AppText>
        ) : null}
      </View>

      <PickFromListModal
        visible={picking}
        title="Add a test to this series"
        items={tests.data
          .filter((test) => !ids.includes(test.id))
          .map((test) => ({
            id: test.id,
            title: test.title,
            subtitle: `${test.isPublished ? 'Shown to students' : 'Draft'} · opens ${formatDateTime(test.startsAt)}`,
          }))}
        emptyMessage="Every test is already in this series. Make a new one with the button above."
        onPick={(testId) => add.mutate({ seriesId: series.id, testIds: [testId] })}
        onClose={() => setPicking(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  padded: { padding: spacing.lg },
  actions: { gap: spacing.md },
});
