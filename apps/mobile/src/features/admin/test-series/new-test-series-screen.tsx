import { EMPTY_TEST_SERIES_FORM } from '@mcc/shared';
import { router } from 'expo-router';

import { routes } from '@/lib/routes';
import { AppText, Screen } from '@/ui';

import { AdminSection } from '../shared/admin-section';
import { TestSeriesForm } from './components/test-series-form';
import { useCreateTestSeries } from './hooks';

export function NewTestSeriesScreen() {
  const create = useCreateTestSeries();

  return (
    <Screen edges={[]}>
      <AppText color="textMuted">
        Name the series. After saving you add its tests. It stays a draft until you switch on “Show
        to students”.
      </AppText>
      <AdminSection title="Details">
        <TestSeriesForm
          initialValues={EMPTY_TEST_SERIES_FORM}
          submitLabel="Create series"
          saving={create.isPending}
          error={create.error}
          onSubmit={(values) =>
            create.mutate(values, {
              onSuccess: (seriesId) => router.replace(routes.admin.testSeries(seriesId)),
            })
          }
        />
      </AdminSection>
    </Screen>
  );
}
