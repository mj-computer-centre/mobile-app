import { HOME_NOTICE_FIELDS, toHomeNotice, type HomeNotice } from '@mcc/shared';

import { run } from '@/lib/data';
import { supabase } from '@/lib/supabase';

/**
 * The centre's notices, in its order. Row-level security leaves out what is switched off or
 * past its time for a student; staff get every one (the admin's list reads the same rows).
 */
export async function fetchHomeNotices(): Promise<HomeNotice[]> {
  const rows = await run(
    supabase()
      .from('home_notices')
      .select(HOME_NOTICE_FIELDS)
      .order('position')
      .order('created_at', { ascending: false }),
  );
  return rows.map(toHomeNotice);
}
