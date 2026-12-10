import { z } from 'zod';

/**
 * Contract of the `youtube-meta` edge function (supabase/functions/youtube-meta). The app
 * validates every response against this schema, so a change on one side fails loudly instead of
 * saving half-filled lessons.
 */
export const youtubeMetaRequestSchema = z.object({
  url: z.string().min(1),
});

export type YoutubeMetaRequest = z.infer<typeof youtubeMetaRequestSchema>;

export const youtubeVideoMetaSchema = z.object({
  videoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
  title: z.string(),
  thumbnailUrl: z.string(),
  durationSeconds: z.number().int().nonnegative().nullable(),
  /** False when the owner switched off "Allow embedding": such videos cannot play in the app. */
  embeddable: z.boolean(),
  privacyStatus: z.string(),
  /**
   * A live stream that is on now ('live') or still to start ('upcoming'); 'none' for an
   * ordinary video. Defaults keep an app that is newer than the function working.
   */
  live: z.enum(['none', 'upcoming', 'live']).catch('none').default('none'),
  /** When the stream starts (as scheduled on YouTube), or when it started. */
  liveStartsAt: z.string().nullable().default(null),
});

export type YoutubeVideoMeta = z.infer<typeof youtubeVideoMetaSchema>;

export const youtubeMetaResponseSchema = z.object({
  kind: z.enum(['video', 'playlist']),
  playlistTitle: z.string().nullable(),
  items: z.array(youtubeVideoMetaSchema),
  /** True when a playlist had more videos than one import takes (see MAX_PLAYLIST_ITEMS). */
  truncated: z.boolean(),
});

export type YoutubeMetaResponse = z.infer<typeof youtubeMetaResponseSchema>;

export const MAX_PLAYLIST_ITEMS = 200;

/** What a new lesson's row holds about a stream: nothing for an ordinary video. */
export function liveColumns(video: Pick<YoutubeVideoMeta, 'live' | 'liveStartsAt'>): {
  live_status: 'upcoming' | 'live' | null;
  live_starts_at: string | null;
} {
  return video.live === 'none'
    ? { live_status: null, live_starts_at: null }
    : { live_status: video.live, live_starts_at: video.liveStartsAt };
}

/** Videos that will not play in the app and why, for warnings in the admin panel. */
export function playbackProblem(video: YoutubeVideoMeta): string | null {
  if (video.privacyStatus === 'private')
    return 'This video is Private on YouTube. Make it Public or Unlisted.';
  if (!video.embeddable)
    return 'Embedding is switched off for this video on YouTube, so it cannot play in the app.';
  return null;
}
