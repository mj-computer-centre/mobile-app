import { describe, expect, it } from 'vitest';

import type { ContentNode, PdfLesson, VideoLesson } from '../catalog/types';
import {
  applyProgress,
  contentProgress,
  nextToWatch,
  resumeAt,
  toLessonProgress,
  videosWatchedLabel,
  watchedShare,
} from './progress';

describe('resumeAt', () => {
  it('starts a new video from the beginning', () => {
    expect(resumeAt(undefined, 300)).toBe(0);
  });

  it('starts a little before where the student stopped', () => {
    expect(resumeAt({ positionSeconds: 125, durationSeconds: 300 })).toBe(122);
  });

  it('starts again from the beginning when the student had barely begun or had finished', () => {
    expect(resumeAt({ positionSeconds: 10, durationSeconds: 300 })).toBe(0);
    expect(resumeAt({ positionSeconds: 290, durationSeconds: 300 })).toBe(0);
  });

  it('uses the lesson’s length when the player never reported one', () => {
    expect(resumeAt({ positionSeconds: 290, durationSeconds: null }, 300)).toBe(0);
    expect(resumeAt({ positionSeconds: 290, durationSeconds: null })).toBe(287);
  });
});

const pdf = (id: string): PdfLesson => ({
  kind: 'pdf',
  id,
  title: id,
  pdfUrl: '',
  sizeBytes: null,
});
const video = (id: string, notes: PdfLesson | null = null): VideoLesson => ({
  kind: 'video',
  id,
  title: id,
  youtubeVideoId: id,
  durationSeconds: 100,
  thumbnailUrl: '',
  notes,
});
const node = (key: string, lesson: VideoLesson | PdfLesson): ContentNode => ({
  type: 'lesson',
  key,
  parentKey: null,
  position: 0,
  lesson,
});

describe('contentProgress', () => {
  const contents: ContentNode[] = [
    node('1', video('v1', pdf('n1'))),
    node('2', video('v2')),
    node('3', pdf('p1')),
    // The same video in a second place counts once.
    node('4', video('v1', pdf('n1'))),
  ];

  it('counts each video and PDF once, and what the student has done', () => {
    const done = new Map([
      ['v1', { done: true }],
      ['v2', { done: false }],
      ['n1', { done: true }],
    ]);
    const progress = contentProgress(contents, done);
    expect(progress).toEqual({ videos: 2, videosWatched: 1, pdfs: 2, pdfsOpened: 1 });
    expect(videosWatchedLabel(progress)).toBe('1 of 2 videos watched');
    expect(watchedShare(progress)).toBe(0.5);
  });

  it('says nothing about videos when there are none', () => {
    expect(videosWatchedLabel({ videos: 0, videosWatched: 0 })).toBeNull();
    expect(watchedShare({ videos: 0, videosWatched: 0 })).toBe(0);
  });
});

describe('toLessonProgress', () => {
  it('reads a row', () => {
    expect(
      toLessonProgress({
        lesson_id: 'v1',
        course_id: 'c1',
        position_seconds: 40,
        duration_seconds: 300,
        completed_at: null,
        last_opened_at: '2026-11-30T10:00:00Z',
      }),
    ).toEqual({
      lessonId: 'v1',
      courseId: 'c1',
      positionSeconds: 40,
      durationSeconds: 300,
      done: false,
      lastOpenedAt: '2026-11-30T10:00:00Z',
    });
  });
});

describe('applyProgress', () => {
  const now = '2026-11-30T12:00:00Z';
  const earlier = {
    lessonId: 'v1',
    courseId: 'c1',
    positionSeconds: 280,
    durationSeconds: 300,
    done: true,
    lastOpenedAt: '2026-11-29T12:00:00Z',
  };

  it('adds a newly opened video at the top, not yet watched', () => {
    const list = applyProgress(
      [earlier],
      { lessonId: 'v2', courseId: 'c1', kind: 'video', positionSeconds: 30, durationSeconds: 200 },
      now,
    );
    expect(list.map((item) => item.lessonId)).toEqual(['v2', 'v1']);
    expect(list[0]).toMatchObject({ positionSeconds: 30, done: false, lastOpenedAt: now });
  });

  it('marks a video watched at nine tenths, and keeps it watched when rewatched', () => {
    const watched = applyProgress(
      [],
      { lessonId: 'v2', courseId: null, kind: 'video', positionSeconds: 180, durationSeconds: 200 },
      now,
    );
    expect(watched[0]?.done).toBe(true);
    const again = applyProgress(
      [earlier],
      { lessonId: 'v1', courseId: null, kind: 'video', positionSeconds: 5, durationSeconds: null },
      now,
    );
    expect(again[0]).toMatchObject({
      positionSeconds: 5,
      durationSeconds: 300,
      courseId: 'c1',
      done: true,
    });
  });

  it('marks a PDF studied as soon as it opens', () => {
    const list = applyProgress(
      [],
      { lessonId: 'p1', courseId: 'c1', kind: 'pdf', positionSeconds: 0, durationSeconds: null },
      now,
    );
    expect(list[0]?.done).toBe(true);
  });
});

describe('nextToWatch', () => {
  const contents: ContentNode[] = [
    node('1', video('v1')),
    node('2', video('v2')),
    node('3', video('v3')),
  ];
  const at = (lessonId: string, positionSeconds: number, done: boolean) => ({
    lessonId,
    courseId: 'c1',
    positionSeconds,
    durationSeconds: 100,
    done,
    lastOpenedAt: '2026-11-30T10:00:00Z',
  });

  it('offers nothing before the course is started', () => {
    expect(nextToWatch(contents, [])).toBeNull();
  });

  it('goes back to a video stopped part-way', () => {
    expect(nextToWatch(contents, [at('v2', 40, false)])).toMatchObject({
      video: { id: 'v2' },
      resuming: true,
    });
  });

  it('moves on to the next video not yet watched', () => {
    expect(nextToWatch(contents, [at('v1', 100, true), at('v2', 95, true)])).toMatchObject({
      video: { id: 'v3' },
      resuming: false,
    });
  });

  it('goes back to an earlier video skipped, and offers nothing once all are watched', () => {
    expect(nextToWatch(contents, [at('v3', 100, true), at('v2', 100, true)])?.video.id).toBe('v1');
    expect(
      nextToWatch(contents, [at('v1', 100, true), at('v2', 100, true), at('v3', 100, true)]),
    ).toBeNull();
  });
});
