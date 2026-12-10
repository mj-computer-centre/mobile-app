// What a live class becomes once YouTube has been asked about it. No requests here: the
// `live-status` function fetches, this decides, and packages/shared tests it.

/** A lesson that is marked as a stream, as the database holds it. */
export interface LiveRow {
  id: string;
  youtube_video_id: string;
  live_status: string;
  live_starts_at: string | null;
  duration_seconds: number | null;
}

/** What YouTube says about a video. */
export interface YoutubeLiveState {
  /** YouTube's `liveBroadcastContent`: on now, still to start, or an ordinary video. */
  state: 'none' | 'upcoming' | 'live';
  scheduledStart: string | null;
  actualStart: string | null;
  actualEnd: string | null;
  /** The recording's length; null or 0 until YouTube has finished making it. */
  durationSeconds: number | null;
}

/** The columns to write; only what changes. */
export interface LivePatch {
  live_status: 'upcoming' | 'live' | null;
  live_starts_at: string | null;
  duration_seconds?: number;
}

/** A stream still "upcoming" this long after its time never happened: it is an ordinary video. */
export const GIVE_UP_AFTER_MS = 24 * 60 * 60 * 1000;

function sameMoment(a: string | null, b: string | null): boolean {
  if (a === null || b === null) return a === b;
  return new Date(a).getTime() === new Date(b).getTime();
}

function secondsBetween(start: string | null, end: string | null): number | null {
  if (!start || !end) return null;
  const seconds = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 1000);
  return seconds > 0 ? seconds : null;
}

/**
 * The change to make to a live class, or null when it stands as it is.
 *
 * - YouTube no longer has the video (deleted, or made private): an ordinary video again; the
 *   player will say it cannot be played.
 * - On now: live, from the moment it really started.
 * - Still to start: upcoming at the time YouTube has (the centre may have moved it); given up
 *   on a day after that time.
 * - Over: an ordinary video, with its length (the recording's, or how long the stream ran
 *   while YouTube is still making the recording).
 */
export function nextLiveState(
  row: LiveRow,
  youtube: YoutubeLiveState | undefined,
  now: number,
): LivePatch | null {
  const ordinary: LivePatch = { live_status: null, live_starts_at: null };
  if (!youtube) return ordinary;

  if (youtube.state === 'live') {
    const startsAt = youtube.actualStart ?? row.live_starts_at ?? new Date(now).toISOString();
    return row.live_status === 'live' && sameMoment(row.live_starts_at, startsAt)
      ? null
      : { live_status: 'live', live_starts_at: startsAt };
  }

  if (youtube.state === 'upcoming') {
    const startsAt = youtube.scheduledStart ?? row.live_starts_at;
    if (startsAt && now - new Date(startsAt).getTime() > GIVE_UP_AFTER_MS) return ordinary;
    return row.live_status === 'upcoming' && sameMoment(row.live_starts_at, startsAt)
      ? null
      : { live_status: 'upcoming', live_starts_at: startsAt };
  }

  const length =
    youtube.durationSeconds && youtube.durationSeconds > 0
      ? youtube.durationSeconds
      : secondsBetween(youtube.actualStart, youtube.actualEnd);
  return length && length !== row.duration_seconds
    ? { ...ordinary, duration_seconds: length }
    : ordinary;
}
