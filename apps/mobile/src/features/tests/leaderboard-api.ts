import {
  toSeriesLeaderboard,
  toTestLeaderboard,
  type Leaderboard,
  type SeriesLeaderboardRow,
  type TestLeaderboardRow,
} from '@mcc/shared';

import { run } from '@/lib/data';
import { supabase } from '@/lib/supabase';

/** A test's leaderboard: the top 10 and the caller's own place. Signed-in students only. */
export async function fetchTestLeaderboard(testId: string): Promise<Leaderboard> {
  const rows = (await run(
    supabase().rpc('test_leaderboard', { p_test_id: testId }),
  )) as unknown as TestLeaderboardRow[];
  return toTestLeaderboard(rows);
}

/** A series' leaderboard: each student's best scores in its tests, added up. */
export async function fetchSeriesLeaderboard(seriesId: string): Promise<Leaderboard> {
  const rows = (await run(
    supabase().rpc('series_leaderboard', { p_series_id: seriesId }),
  )) as unknown as SeriesLeaderboardRow[];
  return toSeriesLeaderboard(rows);
}
