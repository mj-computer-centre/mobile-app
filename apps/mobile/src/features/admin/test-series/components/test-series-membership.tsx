import { toAppError } from '@mcc/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { confirmAction } from '@/lib/platform/confirm';
import { routes } from '@/lib/routes';
import { AppText, Button, Divider, IconButton, ListRow, SkeletonRows, spacing } from '@/ui';

import { PickFromListModal } from '../../shared/pick-from-list-modal';
import { useAdminTestSeries, useSeriesTestActions } from '../hooks';

const tests = (count: number) => `${count} test${count === 1 ? '' : 's'}`;

/**
 * On a test's page: the series it is in, adding it to another, taking it out of one. The test
 * shows on its own in the Tests tab either way.
 */
export function TestSeriesMembership({ testId, testTitle }: { testId: string; testTitle: string }) {
  const series = useAdminTestSeries();
  const { add, remove } = useSeriesTestActions();
  const [picking, setPicking] = useState(false);
  const error = add.error ?? remove.error;

  if (!series.data)
    return (
      <View style={styles.padded}>
        <SkeletonRows count={2} />
      </View>
    );

  const containing = series.data.filter((item) => item.testIds.includes(testId));

  const confirmRemove = async (seriesId: string, seriesTitle: string) => {
    const ok = await confirmAction({
      title: `Take this test out of ${seriesTitle}?`,
      message: `${testTitle} stays under Tests, with its questions and everyone’s results.`,
      confirmLabel: 'Take out',
    });
    if (ok) remove.mutate({ seriesId, testId });
  };

  return (
    <View>
      {containing.length === 0 ? (
        <AppText color="textMuted" style={styles.padded}>
          Not in any series. It shows on its own in the Tests tab.
        </AppText>
      ) : (
        containing.map((item, index) => (
          <View key={item.id}>
            {index > 0 ? <Divider /> : null}
            <ListRow
              title={item.title}
              subtitle={`Test ${item.testIds.indexOf(testId) + 1} of ${item.testIds.length}${item.isPublished ? '' : ' · Draft series'}`}
              accessibilityHint="Opens the series"
              onPress={() => router.push(routes.admin.testSeries(item.id))}
              trailing={
                <IconButton
                  icon="close"
                  label={`Take out of ${item.title}`}
                  disabled={remove.isPending}
                  onPress={() => void confirmRemove(item.id, item.title)}
                />
              }
            />
          </View>
        ))
      )}

      {containing.length > 0 ? <Divider inset={0} /> : null}
      <View style={[styles.padded, styles.actions]}>
        <Button
          label="Add to a series"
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
        title="Add this test to a series"
        items={series.data
          .filter((item) => !item.testIds.includes(testId))
          .map((item) => ({
            id: item.id,
            title: item.title,
            subtitle: `${tests(item.testIds.length)} · ${item.isPublished ? 'Shown to students' : 'Draft'}`,
          }))}
        emptyMessage="No other series. Make one under Admin → Test series."
        onPick={(seriesId) => add.mutate({ seriesId, testIds: [testId] })}
        onClose={() => setPicking(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  padded: { padding: spacing.lg },
  actions: { gap: spacing.md },
});
