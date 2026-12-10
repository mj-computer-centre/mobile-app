import { describe, expect, it } from 'vitest';

import {
  GIVE_UP_AFTER_MS,
  nextLiveState,
  type LiveRow,
  type YoutubeLiveState,
} from '../../../../supabase/functions/_shared/live-state';
import { liveColumns, youtubeVideoMetaSchema } from '../youtube/meta-contract';
import {
  liveLine,
  liveMarks,
  liveOnHome,
  needsLiveCheck,
  toLiveLesson,
  type LiveLesson,
} from './live';

const NOW = new Date(2026, 11, 9, 16, 0, 0).getTime();
const at = (minutesFromNow: number) => new Date(NOW + minutesFromNow * 60_000).toISOString();

function live(over: Partial<LiveLesson> = {}): LiveLesson {
  return {
    lessonId: 'l1',
    title: 'Excel: live class',
    youtubeVideoId: 'aaaaaaaaaaa',
    thumbnailUrl: null,
    status: 'live',
    startsAt: at(-10),
    courseId: 'c1',
    courseTitle: 'ADCA',
    parentKey: null,
    ...over,
  };
}

describe('toLiveLesson', () => {
  const row = {
    lesson_id: 'l1',
    title: 'Excel',
    youtube_video_id: 'aaaaaaaaaaa',
    thumbnail_url: null,
    live_status: 'upcoming',
    live_starts_at: at(60),
    course_id: 'c1',
    course_title: 'ADCA',
    parent_key: 'k1',
  };

  it('maps a row', () => {
    expect(toLiveLesson(row)).toMatchObject({
      lessonId: 'l1',
      status: 'upcoming',
      courseId: 'c1',
      parentKey: 'k1',
    });
  });

  it('shows nothing for a status it does not know', () => {
    expect(toLiveLesson({ ...row, live_status: 'premiere' })).toBeNull();
  });
});

describe('liveLine', () => {
  it('says a class is on', () => {
    expect(liveLine(live(), NOW)).toBe('Live now');
  });

  it('counts down the last hour', () => {
    expect(liveLine(live({ status: 'upcoming', startsAt: at(12) }), NOW)).toBe(
      'Starts in 12 minutes',
    );
  });

  it('gives the time for later today and the day for later', () => {
    expect(liveLine(live({ status: 'upcoming', startsAt: at(90) }), NOW)).toBe('Today at 5:30 PM');
    expect(liveLine(live({ status: 'upcoming', startsAt: at(26 * 60) }), NOW)).toBe(
      'Thu, 10 Dec, 6:00 PM',
    );
  });

  it('says a class is about to start once its time has come', () => {
    expect(liveLine(live({ status: 'upcoming', startsAt: at(-3) }), NOW)).toBe('Starting soon');
    expect(liveLine(live({ status: 'upcoming', startsAt: null }), NOW)).toBe('Live class soon');
  });
});

describe('liveOnHome', () => {
  const lives = [
    live({ lessonId: 'next-week', status: 'upcoming', startsAt: at(8 * 24 * 60) }),
    live({ lessonId: 'tomorrow', status: 'upcoming', startsAt: at(24 * 60) }),
    live({ lessonId: 'on' }),
    live({ lessonId: 'in-an-hour', status: 'upcoming', startsAt: at(60) }),
    live({ lessonId: 'never-started', status: 'upcoming', startsAt: at(-5 * 60) }),
    live({ lessonId: 'late', status: 'upcoming', startsAt: at(-20) }),
    live({ lessonId: 'no-time', status: 'upcoming', startsAt: null }),
    live({ lessonId: 'in-two-days', status: 'upcoming', startsAt: at(48 * 60) }),
  ];

  it('shows what is on, and the next three still to start, soonest first', () => {
    const shown = liveOnHome(lives, NOW);
    expect(shown.now.map((item) => item.lessonId)).toEqual(['on']);
    expect(shown.soon.map((item) => item.lessonId)).toEqual(['late', 'in-an-hour', 'tomorrow']);
  });

  it('shows nothing when nothing is live', () => {
    expect(liveOnHome([], NOW)).toEqual({ now: [], soon: [] });
  });
});

describe('needsLiveCheck', () => {
  it('asks while a class is on, due, late, or has no time', () => {
    expect(needsLiveCheck([live()], NOW)).toBe(true);
    expect(needsLiveCheck([live({ status: 'upcoming', startsAt: at(20) })], NOW)).toBe(true);
    expect(needsLiveCheck([live({ status: 'upcoming', startsAt: at(-20) })], NOW)).toBe(true);
    expect(needsLiveCheck([live({ status: 'upcoming', startsAt: null })], NOW)).toBe(true);
  });

  it('leaves a class set for later alone', () => {
    expect(needsLiveCheck([live({ status: 'upcoming', startsAt: at(45) })], NOW)).toBe(false);
    expect(needsLiveCheck([], NOW)).toBe(false);
  });
});

describe('liveMarks', () => {
  it('gives each live class its line, by lesson', () => {
    const marks = liveMarks(
      [live(), live({ lessonId: 'l2', status: 'upcoming', startsAt: at(5) })],
      NOW,
    );
    expect(marks.get('l1')).toEqual({ label: 'Live now', now: true });
    expect(marks.get('l2')).toEqual({ label: 'Starts in 5 minutes', now: false });
    expect(marks.get('l3')).toBeUndefined();
  });
});

describe('what YouTube says about a new video', () => {
  const base = {
    videoId: 'aaaaaaaaaaa',
    title: 'Excel',
    thumbnailUrl: 'https://i.ytimg.com/vi/aaaaaaaaaaa/hqdefault.jpg',
    durationSeconds: null,
    embeddable: true,
    privacyStatus: 'unlisted',
  };

  it('reads an answer from before live classes as an ordinary video', () => {
    const video = youtubeVideoMetaSchema.parse(base);
    expect(video.live).toBe('none');
    expect(liveColumns(video)).toEqual({ live_status: null, live_starts_at: null });
  });

  it('keeps a stream and its time', () => {
    const video = youtubeVideoMetaSchema.parse({ ...base, live: 'upcoming', liveStartsAt: at(60) });
    expect(liveColumns(video)).toEqual({ live_status: 'upcoming', live_starts_at: at(60) });
  });

  it('never keeps a time for an ordinary video, or a state it does not know', () => {
    expect(liveColumns({ live: 'none', liveStartsAt: at(60) })).toEqual({
      live_status: null,
      live_starts_at: null,
    });
    expect(youtubeVideoMetaSchema.parse({ ...base, live: 'premiere' }).live).toBe('none');
  });
});

describe('nextLiveState (the live-status function)', () => {
  const row = (over: Partial<LiveRow> = {}): LiveRow => ({
    id: 'l1',
    youtube_video_id: 'aaaaaaaaaaa',
    live_status: 'upcoming',
    live_starts_at: at(10),
    duration_seconds: null,
    ...over,
  });
  const youtube = (over: Partial<YoutubeLiveState> = {}): YoutubeLiveState => ({
    state: 'upcoming',
    scheduledStart: at(10),
    actualStart: null,
    actualEnd: null,
    durationSeconds: null,
    ...over,
  });
  const ORDINARY = { live_status: null, live_starts_at: null };

  it('leaves a class that stands as YouTube says', () => {
    expect(nextLiveState(row(), youtube(), NOW)).toBeNull();
    expect(
      nextLiveState(
        row({ live_status: 'live', live_starts_at: at(-5) }),
        youtube({ state: 'live', actualStart: at(-5) }),
        NOW,
      ),
    ).toBeNull();
  });

  it('compares moments, not how they are written', () => {
    const written = new Date(NOW + 600_000).toISOString().replace('.000Z', '+00:00');
    expect(nextLiveState(row({ live_starts_at: written }), youtube(), NOW)).toBeNull();
  });

  it('starts a class from the moment it really started', () => {
    expect(nextLiveState(row(), youtube({ state: 'live', actualStart: at(-2) }), NOW)).toEqual({
      live_status: 'live',
      live_starts_at: at(-2),
    });
  });

  it('follows a class the centre moved', () => {
    expect(nextLiveState(row(), youtube({ scheduledStart: at(120) }), NOW)).toEqual({
      live_status: 'upcoming',
      live_starts_at: at(120),
    });
  });

  it('gives up on a class a day after its time', () => {
    const longAgo = new Date(NOW - GIVE_UP_AFTER_MS - 60_000).toISOString();
    expect(
      nextLiveState(row({ live_starts_at: longAgo }), youtube({ scheduledStart: longAgo }), NOW),
    ).toEqual(ORDINARY);
  });

  it('makes an ended class an ordinary video, with its length', () => {
    const ended = row({ live_status: 'live', live_starts_at: at(-60) });
    expect(nextLiveState(ended, youtube({ state: 'none', durationSeconds: 3540 }), NOW)).toEqual({
      ...ORDINARY,
      duration_seconds: 3540,
    });
    // YouTube is still making the recording: how long the stream ran will do.
    expect(
      nextLiveState(
        ended,
        youtube({ state: 'none', durationSeconds: 0, actualStart: at(-60), actualEnd: at(-1) }),
        NOW,
      ),
    ).toEqual({ ...ORDINARY, duration_seconds: 59 * 60 });
    expect(nextLiveState(ended, youtube({ state: 'none' }), NOW)).toEqual(ORDINARY);
  });

  it('makes a video YouTube no longer has an ordinary video', () => {
    expect(nextLiveState(row(), undefined, NOW)).toEqual(ORDINARY);
  });
});
