// Minimal YouTube Data API v3 client: video details, playlist contents, and whether a video is
// a live stream.
// Quota: videos.list, playlists.list and playlistItems.list cost 1 unit per call; a 200-video
// playlist costs about 9 units of the free 10,000 a day.
import type { YoutubeLiveState } from './live-state.ts';
import { parseIsoDuration } from './youtube-parsing.ts';

const API = 'https://www.googleapis.com/youtube/v3';
const TIMEOUT_MS = 10_000;
export const MAX_PLAYLIST_ITEMS = 200; // keep in sync with packages/shared meta-contract.ts

export interface VideoMeta {
  videoId: string;
  title: string;
  thumbnailUrl: string;
  durationSeconds: number | null;
  embeddable: boolean;
  privacyStatus: string;
  /** A live stream that is on now or still to start; 'none' for an ordinary video. */
  live: 'none' | 'upcoming' | 'live';
  /** When the stream starts (as scheduled), or when it started. */
  liveStartsAt: string | null;
}

interface Thumbnail {
  url?: string;
}

interface VideoResource {
  id: string;
  snippet?: {
    title?: string;
    thumbnails?: Record<string, Thumbnail | undefined>;
    liveBroadcastContent?: string;
  };
  contentDetails?: { duration?: string };
  status?: { embeddable?: boolean; privacyStatus?: string };
  liveStreamingDetails?: {
    scheduledStartTime?: string;
    actualStartTime?: string;
    actualEndTime?: string;
  };
}

function toLiveState(video: VideoResource): YoutubeLiveState {
  const said = video.snippet?.liveBroadcastContent;
  const details = video.liveStreamingDetails;
  return {
    state: said === 'live' || said === 'upcoming' ? said : 'none',
    scheduledStart: details?.scheduledStartTime ?? null,
    actualStart: details?.actualStartTime ?? null,
    actualEnd: details?.actualEndTime ?? null,
    durationSeconds: video.contentDetails?.duration
      ? parseIsoDuration(video.contentDetails.duration)
      : null,
  };
}

async function call<T>(
  path: string,
  params: Record<string, string>,
  apiKey: string,
): Promise<T | null> {
  const query = new URLSearchParams({ ...params, key: apiKey });
  const response = await fetch(`${API}/${path}?${query}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`YouTube API ${path} answered ${response.status}`);
  return (await response.json()) as T;
}

function toVideoMeta(video: VideoResource): VideoMeta {
  const thumbs = video.snippet?.thumbnails ?? {};
  const live = toLiveState(video);
  return {
    videoId: video.id,
    title: video.snippet?.title?.slice(0, 200) || 'Untitled video',
    thumbnailUrl:
      thumbs.high?.url ??
      thumbs.medium?.url ??
      thumbs.default?.url ??
      `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`,
    durationSeconds: video.contentDetails?.duration
      ? parseIsoDuration(video.contentDetails.duration)
      : null,
    embeddable: video.status?.embeddable ?? false,
    privacyStatus: video.status?.privacyStatus ?? 'unknown',
    live: live.state,
    liveStartsAt:
      live.state === 'live'
        ? (live.actualStart ?? live.scheduledStart)
        : live.state === 'upcoming'
          ? live.scheduledStart
          : null,
  };
}

/** Details for up to any number of ids, in the order given. Missing (deleted) videos are skipped. */
export async function fetchVideos(ids: string[], apiKey: string): Promise<VideoMeta[]> {
  const byId = new Map<string, VideoMeta>();
  for (let start = 0; start < ids.length; start += 50) {
    const batch = ids.slice(start, start + 50);
    const page = await call<{ items?: VideoResource[] }>(
      'videos',
      {
        part: 'snippet,contentDetails,status,liveStreamingDetails',
        id: batch.join(','),
        maxResults: '50',
      },
      apiKey,
    );
    for (const video of page?.items ?? []) byId.set(video.id, toVideoMeta(video));
  }
  return ids.map((id) => byId.get(id)).filter((video): video is VideoMeta => video !== undefined);
}

/**
 * What YouTube says about each stream, by video id (up to 50 ids: one request, one unit of
 * quota). A video YouTube no longer has is missing from the answer.
 */
export async function fetchLiveStates(
  ids: string[],
  apiKey: string,
): Promise<Map<string, YoutubeLiveState>> {
  const states = new Map<string, YoutubeLiveState>();
  if (ids.length === 0) return states;
  const page = await call<{ items?: VideoResource[] }>(
    'videos',
    {
      part: 'snippet,contentDetails,liveStreamingDetails',
      id: ids.slice(0, 50).join(','),
      maxResults: '50',
    },
    apiKey,
  );
  for (const video of page?.items ?? []) states.set(video.id, toLiveState(video));
  return states;
}

export interface PlaylistMeta {
  title: string;
  items: VideoMeta[];
  truncated: boolean;
}

/** The playlist's title and videos in playlist order, or null if YouTube cannot find it. */
export async function fetchPlaylist(
  playlistId: string,
  apiKey: string,
): Promise<PlaylistMeta | null> {
  const info = await call<{ items?: { snippet?: { title?: string } }[] }>(
    'playlists',
    { part: 'snippet', id: playlistId },
    apiKey,
  );
  const title = info?.items?.[0]?.snippet?.title;
  if (!title) return null;

  const videoIds: string[] = [];
  let pageToken: string | undefined;
  let truncated = false;
  do {
    const page = await call<{
      items?: { contentDetails?: { videoId?: string } }[];
      nextPageToken?: string;
    }>(
      'playlistItems',
      {
        part: 'contentDetails',
        playlistId,
        maxResults: '50',
        ...(pageToken ? { pageToken } : {}),
      },
      apiKey,
    );
    for (const item of page?.items ?? []) {
      const id = item.contentDetails?.videoId;
      if (id && !videoIds.includes(id)) videoIds.push(id);
    }
    pageToken = page?.nextPageToken;
    if (videoIds.length >= MAX_PLAYLIST_ITEMS) {
      truncated = Boolean(pageToken) || videoIds.length > MAX_PLAYLIST_ITEMS;
      break;
    }
  } while (pageToken);

  const items = await fetchVideos(videoIds.slice(0, MAX_PLAYLIST_ITEMS), apiKey);
  return { title, items, truncated };
}
