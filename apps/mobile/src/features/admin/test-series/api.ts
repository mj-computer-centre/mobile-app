import {
  testSeriesFormToRow,
  toTestSeries,
  type TestSeries,
  type TestSeriesFormValues,
  type TestSeriesRow,
} from '@mcc/shared';

import { run, runVoid } from '@/lib/data';
import { supabase } from '@/lib/supabase';

/** Every series, drafts included, in the order students see them, with all their tests. */
export async function fetchAdminTestSeries(): Promise<TestSeries[]> {
  const rows = await run(
    supabase()
      .from('test_series')
      .select('id, title, description, is_published, test_series_items(test_id, position)')
      .order('position')
      .order('created_at'),
  );
  return (rows as TestSeriesRow[]).map(toTestSeries);
}

export async function createTestSeries(
  values: TestSeriesFormValues,
  createdBy: string,
): Promise<string> {
  const row = await run(
    supabase()
      .from('test_series')
      .insert({ ...testSeriesFormToRow(values), created_by: createdBy })
      .select('id')
      .single(),
  );
  return row.id;
}

export async function updateTestSeries(
  seriesId: string,
  values: TestSeriesFormValues,
): Promise<void> {
  await runVoid(
    supabase().from('test_series').update(testSeriesFormToRow(values)).eq('id', seriesId),
  );
}

export async function setTestSeriesPublished(
  seriesId: string,
  isPublished: boolean,
): Promise<void> {
  await runVoid(
    supabase().from('test_series').update({ is_published: isPublished }).eq('id', seriesId),
  );
}

/** Deletes the series and its list. The tests stay, with their questions and results. */
export async function deleteTestSeries(seriesId: string): Promise<void> {
  await runVoid(supabase().from('test_series').delete().eq('id', seriesId));
}

/** Adds tests at the end of the series. Tests already in it stay where they are. */
export async function addTestsToSeries(seriesId: string, testIds: string[]): Promise<void> {
  await runVoid(
    supabase().rpc('add_tests_to_series', { p_series_id: seriesId, p_test_ids: testIds }),
  );
}

export async function removeTestFromSeries(seriesId: string, testId: string): Promise<void> {
  await runVoid(
    supabase().rpc('remove_test_from_series', { p_series_id: seriesId, p_test_id: testId }),
  );
}

/** `testIds` lists every test in the series, in the new order. */
export async function reorderSeriesTests(seriesId: string, testIds: string[]): Promise<void> {
  await runVoid(
    supabase().rpc('reorder_series_tests', { p_series_id: seriesId, p_test_ids: testIds }),
  );
}

/** `seriesIds` lists every series, in the new order. */
export async function reorderTestSeries(seriesIds: string[]): Promise<void> {
  await runVoid(supabase().rpc('reorder_test_series', { p_series_ids: seriesIds }));
}
