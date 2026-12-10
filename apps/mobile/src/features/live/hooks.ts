import {
  LIVE_CHECK_EVERY_MS,
  liveMarks,
  needsLiveCheck,
  type LiveLesson,
  type LiveMark,
} from '@mcc/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useState } from 'react';

import { devBypass } from '@/lib/dev-bypass';

import { askYoutubeAboutLive, fetchLiveLessons } from './api';

export const liveKeys = {
  all: ['live'] as const,
  lessons: ['live', 'lessons'] as const,
};

/**
 * The live classes: on now, or still to start. `watch` is for a screen that is in front and
 * shows them (Home): it asks again every minute while there is a class, every three minutes
 * otherwise, so a class that starts shows up without the student doing anything. Other screens
 * read what is already there and ask again when the app comes back to the front.
 */
export function useLiveLessons({ watch = false }: { watch?: boolean } = {}) {
  return useQuery({
    queryKey: liveKeys.lessons,
    queryFn: fetchLiveLessons,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    refetchInterval: (query) => {
      if (!watch) return false;
      return (query.state.data?.length ?? 0) > 0 ? LIVE_CHECK_EVERY_MS : 3 * LIVE_CHECK_EVERY_MS;
    },
  });
}

/**
 * While a class is on or about to start, has YouTube asked once a minute whether it still is
 * (the database only knows what YouTube last said), and reads the list again when something
 * changed. With classes only on later days, YouTube is asked once each time the screen comes
 * to the front; with no class at all, never.
 */
export function useWatchLive(lives: readonly LiveLesson[] | undefined, inFront: boolean): void {
  const queryClient = useQueryClient();
  const due = useEffectEvent(() => needsLiveCheck(lives ?? [], Date.now()));
  const anyLive = (lives?.length ?? 0) > 0;

  useEffect(() => {
    if (!inFront || !anyLive || devBypass) return undefined;
    let stopped = false;
    // The first look, each time the screen comes to the front, is always taken: the centre may
    // have moved a class to an earlier time on YouTube, which only YouTube knows.
    let first = true;
    const ask = async () => {
      if (!first && !due()) return;
      first = false;
      try {
        const answer = await askYoutubeAboutLive();
        if (!stopped && answer.changed > 0) {
          void queryClient.invalidateQueries({ queryKey: liveKeys.all });
        }
      } catch {
        // YouTube or the network did not answer: the next minute asks again.
      }
    };
    void ask();
    const timer = setInterval(() => void ask(), LIVE_CHECK_EVERY_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [inFront, anyLive, queryClient]);
}

/** The time, read again every half minute: "Starts in 12 minutes" keeps counting. */
function useSlowClock(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

const NO_MARKS: ReadonlyMap<string, LiveMark> = new Map();

/**
 * "Live now" or "Starts in 12 minutes" for each video that is a live class, by lesson id, for
 * the rows of a course's lists. Empty when no class is near, which is nearly always.
 */
export function useLiveMarks(): ReadonlyMap<string, LiveMark> {
  const lives = useLiveLessons();
  const now = useSlowClock();
  if (!lives.data || lives.data.length === 0) return NO_MARKS;
  return liveMarks(lives.data, now);
}

/** Whether this video is a class that is on now: the player then starts at the live edge. */
export function useIsLiveNow(lessonId: string): boolean {
  const lives = useLiveLessons();
  return Boolean(lives.data?.some((live) => live.lessonId === lessonId && live.status === 'live'));
}
