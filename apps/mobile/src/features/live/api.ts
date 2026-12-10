import {
  liveStatusResponseSchema,
  toLiveLesson,
  type LiveLesson,
  type LiveStatusResponse,
} from '@mcc/shared';

import { invokeFunction, run } from '@/lib/data';
import { supabase } from '@/lib/supabase';

/**
 * The live classes this person can open: on now first, then those still to start. The database
 * leaves out a class in a course they cannot open.
 */
export async function fetchLiveLessons(): Promise<LiveLesson[]> {
  const rows = await run(supabase().rpc('live_lessons'));
  return rows.flatMap((row) => {
    const live = toLiveLesson(row);
    return live ? [live] : [];
  });
}

/**
 * Has the `live-status` function ask YouTube whether the classes are on. However many phones
 * ask, YouTube is asked at most once in 45 seconds; `changed` says whether anything moved.
 */
export async function askYoutubeAboutLive(): Promise<LiveStatusResponse> {
  return invokeFunction('live-status', {}, liveStatusResponseSchema);
}
