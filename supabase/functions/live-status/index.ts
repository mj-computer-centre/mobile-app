// POST {} → { checked, changed }: asks YouTube whether the centre's live classes are on, and
// writes what it says to the lessons (supabase/migrations/20261209000300_live_classes.sql).
// Any signed-in person may call it: the app does while Home is open and a class is live or
// about to be. However many call, YouTube is asked at most once in 45 seconds (claim_live_check
// gives the turn), and one question covers every stream. Response shape:
// liveStatusResponseSchema in packages/shared.
import { requireUser, serviceClient } from '../_shared/auth.ts';
import { errorResponse, json, preflight } from '../_shared/http.ts';
import { nextLiveState, type LiveRow } from '../_shared/live-state.ts';
import { fetchLiveStates } from '../_shared/youtube-api.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return errorResponse('unknown', 405);

  const caller = await requireUser(req);
  if (caller instanceof Response) return caller;

  const apiKey = Deno.env.get('YOUTUBE_API_KEY');
  if (!apiKey) {
    console.error('live-status: YOUTUBE_API_KEY is not set');
    return errorResponse('youtube_unavailable', 503);
  }

  // The caller is only known to be signed in; what follows is the centre's own housekeeping,
  // the same whoever asked, so it runs with the function's rights.
  const admin = serviceClient();
  const turn = await admin.rpc('claim_live_check');
  if (turn.error) {
    console.error('live-status: could not claim a turn', turn.error.message);
    return errorResponse('unknown', 500);
  }
  if (turn.data !== true) return json({ checked: false, changed: 0 });

  const lessons = await admin
    .from('lessons')
    .select('id, youtube_video_id, live_status, live_starts_at, duration_seconds')
    .not('live_status', 'is', null)
    .not('youtube_video_id', 'is', null)
    .limit(50);
  if (lessons.error) {
    console.error('live-status: could not read the live classes', lessons.error.message);
    return errorResponse('unknown', 500);
  }
  const rows = lessons.data as LiveRow[];
  if (rows.length === 0) return json({ checked: true, changed: 0 });

  let changed = 0;
  try {
    const states = await fetchLiveStates(
      rows.map((row) => row.youtube_video_id),
      apiKey,
    );
    const now = Date.now();
    for (const row of rows) {
      const patch = nextLiveState(row, states.get(row.youtube_video_id), now);
      if (!patch) continue;
      // Only a row that still stands as it was read: a change by the centre in between wins.
      const saved = await admin
        .from('lessons')
        .update(patch)
        .eq('id', row.id)
        .eq('live_status', row.live_status)
        .select('id');
      if (saved.error) console.error('live-status: could not save a class', saved.error.message);
      else changed += saved.data.length;
    }
  } catch (error) {
    console.error(
      'live-status: YouTube request failed',
      error instanceof Error ? error.message : error,
    );
    return errorResponse('youtube_unavailable', 502);
  }
  return json({ checked: true, changed });
});
