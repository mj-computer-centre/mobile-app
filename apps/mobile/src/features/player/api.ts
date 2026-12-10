import { toVideoRating, type VideoRating } from '@mcc/shared';

import { run } from '@/lib/data';
import { supabase } from '@/lib/supabase';

/** A video's stars: the average, how many gave stars, and this person's own. */
export async function fetchVideoRating(lessonId: string): Promise<VideoRating> {
  const rows = await run(supabase().rpc('lesson_rating', { p_lesson_id: lessonId }));
  return toVideoRating(rows[0]);
}

/** Gives the video one to five stars; answers with its stars as they stand afterwards. */
export async function rateVideo(lessonId: string, stars: number): Promise<VideoRating> {
  const rows = await run(supabase().rpc('rate_lesson', { p_lesson_id: lessonId, p_stars: stars }));
  return toVideoRating(rows[0]);
}
