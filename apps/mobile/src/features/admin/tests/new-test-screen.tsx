import { newTestForm, toAppError } from '@mcc/shared';
import { router } from 'expo-router';
import { useState } from 'react';

import { showMessage } from '@/lib/platform/confirm';
import { routes } from '@/lib/routes';
import { AppText, Screen } from '@/ui';

import { AdminSection } from '../shared/admin-section';
import { ChoiceField } from '../shared/choice-field';
import { PickFromListModal } from '../shared/pick-from-list-modal';
import { useAdminTestSeries, useSeriesTestActions } from '../test-series/hooks';
import { TestDetailsForm } from './components/test-details-form';
import { useCreateTest } from './hooks';

/**
 * A new test. `seriesId` comes from a series' "Make a new test": the series is chosen already,
 * and the test goes into it as soon as it is saved.
 */
export function NewTestScreen({ seriesId: fromSeries }: { seriesId?: string | undefined }) {
  const create = useCreateTest();
  const series = useAdminTestSeries();
  const { add } = useSeriesTestActions();
  // The starting dates depend on today, so they are worked out once, when the screen opens.
  const [initialValues] = useState(() => newTestForm());
  const [seriesId, setSeriesId] = useState(fromSeries ?? '');
  const [pickingSeries, setPickingSeries] = useState(false);
  const chosen = series.data?.find((item) => item.id === seriesId);

  const save = (values: Parameters<typeof create.mutate>[0]) =>
    create.mutate(values, {
      onSuccess: async (testId) => {
        if (seriesId) {
          try {
            await add.mutateAsync({ seriesId, testIds: [testId] });
          } catch (error) {
            showMessage(
              'The test is made, but not in the series',
              `${toAppError(error).message} Add it from the test’s page, under Test series.`,
            );
          }
        }
        router.replace(routes.admin.test(testId));
      },
    });

  return (
    <Screen edges={[]}>
      <AppText color="textMuted">
        Start with the details. After saving you add the questions. The test stays a draft until you
        switch on “Show to students”.
      </AppText>
      <AdminSection title="Details">
        <TestDetailsForm
          initialValues={initialValues}
          submitLabel={chosen ? `Create test in ${chosen.title}` : 'Create test'}
          saving={create.isPending || add.isPending}
          error={create.error}
          onSubmit={save}
          extraFields={
            <ChoiceField
              label="Series (optional)"
              icon="format-list-numbered"
              chosen={seriesId ? (chosen?.title ?? 'A series') : undefined}
              placeholder="Not in a series"
              chooseLabel="Put it in a series"
              hint="The test goes at the end of the series. It can be in more series later, from its page."
              onChoose={() => setPickingSeries(true)}
              onClear={() => setSeriesId('')}
            />
          }
        />
      </AdminSection>

      <PickFromListModal
        visible={pickingSeries}
        title="Which series is this test for?"
        items={series.data?.map((item) => ({
          id: item.id,
          title: item.title,
          subtitle: `${item.testIds.length} test${item.testIds.length === 1 ? '' : 's'} · ${item.isPublished ? 'Shown to students' : 'Draft'}`,
        }))}
        emptyMessage="No series yet. Make one under Tests → Series."
        onPick={setSeriesId}
        onClose={() => setPickingSeries(false)}
      />
    </Screen>
  );
}
