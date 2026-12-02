import { toTestSeries, type TestSeries, type TestSeriesRow } from '@mcc/shared';

import { run } from '@/lib/data';
import { supabase } from '@/lib/supabase';

/**
 * Published test series with their tests in order. Row-level security leaves out draft tests;
 * the filter on `is_published` keeps staff on the same list students see (they can read drafts).
 */
export async function fetchTestSeries(): Promise<TestSeries[]> {
  const rows = await run(
    supabase()
      .from('test_series')
      .select('id, title, description, is_published, test_series_items(test_id, position)')
      .eq('is_published', true)
      .order('position')
      .order('created_at'),
  );
  return (rows as TestSeriesRow[]).map(toTestSeries);
}
