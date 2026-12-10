import { describe, expect, it } from 'vitest';

import {
  MAX_NOTICES_ON_HOME,
  noticeButtonLabel,
  noticesFor,
  noticeStanding,
  toHomeNotice,
  type HomeNotice,
  type HomeNoticeRow,
} from './notices';

const NOW = Date.parse('2026-12-06T10:00:00+05:30');

function row(partial: Partial<HomeNoticeRow> = {}): HomeNoticeRow {
  return {
    id: 'n1',
    title: 'Today’s class',
    body: 'MS Excel at 4 pm.',
    kind: 'class',
    link_kind: 'none',
    course_id: null,
    link_url: null,
    link_label: null,
    audience: 'all',
    ends_at: null,
    is_active: true,
    ...partial,
  };
}

function notice(id: string, partial: Partial<HomeNoticeRow> = {}): HomeNotice {
  return toHomeNotice(row({ id, title: id, ...partial }));
}

describe('reading a notice', () => {
  it('keeps its words, its look and where it shows', () => {
    expect(toHomeNotice(row({ audience: 'app' }))).toEqual({
      id: 'n1',
      title: 'Today’s class',
      body: 'MS Excel at 4 pm.',
      kind: 'class',
      link: { kind: 'none' },
      linkLabel: null,
      audience: 'app',
      endsAt: null,
      isActive: true,
      needsNewerApp: false,
    });
  });

  it('reads each kind of button', () => {
    expect(toHomeNotice(row({ link_kind: 'store' })).link).toEqual({ kind: 'store' });
    expect(toHomeNotice(row({ link_kind: 'course', course_id: 'c1' })).link).toEqual({
      kind: 'course',
      courseId: 'c1',
    });
    expect(
      toHomeNotice(row({ link_kind: 'url', link_url: 'https://forms.example/a' })).link,
    ).toEqual({ kind: 'url', url: 'https://forms.example/a' });
  });

  it('drops a button it cannot open', () => {
    // The course was deleted: the database keeps the notice and clears the course.
    expect(toHomeNotice(row({ link_kind: 'course', course_id: null })).link).toEqual({
      kind: 'none',
    });
    expect(toHomeNotice(row({ link_kind: 'url', link_url: null })).link).toEqual({ kind: 'none' });
    expect(toHomeNotice(row({ link_kind: 'url', link_url: 'javascript:alert(1)' })).link).toEqual({
      kind: 'none',
    });
    expect(toHomeNotice(row({ link_kind: 'url', link_url: 'http://plain.example' })).link).toEqual({
      kind: 'none',
    });
  });

  it('takes what a newer build added as the plainest it knows', () => {
    const read = toHomeNotice(row({ kind: 'party', audience: 'ios', link_kind: 'video' }));
    expect(read).toMatchObject({ kind: 'info', audience: 'all', link: { kind: 'none' } });
  });

  it('marks a notice it could not read in full, so that it is not saved from this build', () => {
    expect(toHomeNotice(row()).needsNewerApp).toBe(false);
    expect(toHomeNotice(row({ kind: 'party' })).needsNewerApp).toBe(true);
    expect(toHomeNotice(row({ audience: 'ios' })).needsNewerApp).toBe(true);
    expect(toHomeNotice(row({ link_kind: 'video' })).needsNewerApp).toBe(true);
    // A course that was deleted is not a newer build's doing.
    expect(toHomeNotice(row({ link_kind: 'course', course_id: null })).needsNewerApp).toBe(false);
  });
});

describe('the words on the button', () => {
  it('uses the centre’s words, or its own for that kind of button', () => {
    expect(noticeButtonLabel(toHomeNotice(row()))).toBeNull();
    expect(noticeButtonLabel(toHomeNotice(row({ link_kind: 'store' })))).toBe('Update the app');
    expect(noticeButtonLabel(toHomeNotice(row({ link_kind: 'course', course_id: 'c1' })))).toBe(
      'Open the course',
    );
    expect(
      noticeButtonLabel(
        toHomeNotice(
          row({ link_kind: 'url', link_url: 'https://a.example', link_label: ' Join now ' }),
        ),
      ),
    ).toBe('Join now');
  });

  it('gives no words to a button that was dropped', () => {
    const read = toHomeNotice(row({ link_kind: 'course', course_id: null, link_label: 'See it' }));
    expect(noticeButtonLabel(read)).toBeNull();
  });
});

describe('what Home shows', () => {
  const all = [
    notice('update', { audience: 'app' }),
    notice('off', { is_active: false }),
    notice('over', { ends_at: '2026-12-06T09:00:00+05:30' }),
    notice('class', { ends_at: '2026-12-06T23:59:00+05:30' }),
    notice('web only', { audience: 'web' }),
    notice('holiday'),
    notice('fees'),
  ];

  it('shows what is on, not over and meant for that place, in order', () => {
    expect(noticesFor(all, 'app', NOW).map((item) => item.id)).toEqual([
      'update',
      'class',
      'holiday',
    ]);
    expect(noticesFor(all, 'web', NOW).map((item) => item.id)).toEqual([
      'class',
      'web only',
      'holiday',
    ]);
  });

  it('never shows more than the first few', () => {
    expect(noticesFor(all, 'app', NOW)).toHaveLength(MAX_NOTICES_ON_HOME);
    expect(noticesFor([], 'app', NOW)).toEqual([]);
  });

  it('takes a notice down the moment its time comes, while the app is open', () => {
    const end = Date.parse('2026-12-06T23:59:00+05:30');
    expect(noticesFor(all, 'app', end - 1).map((item) => item.id)).toContain('class');
    expect(noticesFor(all, 'app', end).map((item) => item.id)).toEqual([
      'update',
      'holiday',
      'fees',
    ]);
  });

  it('tells staff where each notice stands', () => {
    const standing = (id: string) => {
      const found = all.find((item) => item.id === id);
      if (!found) throw new Error(id);
      return noticeStanding(found, all, NOW);
    };
    expect(standing('update')).toEqual({ standing: 'showing', line: 'Showing in the app' });
    expect(standing('web only')).toEqual({ standing: 'showing', line: 'Showing on the website' });
    expect(standing('holiday')).toEqual({ standing: 'showing', line: 'Showing on Home' });
    expect(standing('class').standing).toBe('showing');
    expect(standing('class').line).toMatch(/^Showing on Home until .*6 Dec/);
    expect(standing('off')).toEqual({ standing: 'off', line: 'Off: students do not see it' });
    expect(standing('over').standing).toBe('ended');
    expect(standing('over').line).toMatch(/^Ended .*6 Dec/);
    // Fourth in the app and fourth on the website: on, and seen by nobody.
    expect(standing('fees').standing).toBe('crowded');
    expect(standing('fees').line).toContain('only the first 3 show');
  });

  it('says so when a notice shows in one place and is pushed out of the other', () => {
    // The app counts "update" among its three; the website does not, and so has room for more.
    const list = [
      notice('fees'),
      notice('holiday'),
      notice('update', { audience: 'app' }),
      notice('class'),
    ];
    expect(noticesFor(list, 'app', NOW).map((item) => item.id)).toEqual([
      'fees',
      'holiday',
      'update',
    ]);
    expect(noticesFor(list, 'web', NOW).map((item) => item.id)).toEqual([
      'fees',
      'holiday',
      'class',
    ]);
    const last = list[3];
    if (!last) throw new Error('class');
    expect(noticeStanding(last, list, NOW)).toEqual({
      standing: 'partly',
      line: 'Showing on the website, but not in the app: only the first 3 show there. Move it up, or switch one off.',
    });
    // The other way round: a website-only notice ahead of it pushes one out of the website.
    const other = [
      notice('fees'),
      notice('holiday'),
      notice('form', { audience: 'web' }),
      notice('class'),
    ];
    const pushed = other[3];
    if (!pushed) throw new Error('class');
    expect(noticeStanding(pushed, other, NOW).standing).toBe('partly');
    expect(noticeStanding(pushed, other, NOW).line).toMatch(
      /^Showing in the app, but not on the website/,
    );
    // A notice for one place only is either showing there or not: never "partly".
    const appOnly = [notice('a'), notice('b'), notice('c'), notice('update', { audience: 'app' })];
    const crowded = appOnly[3];
    if (!crowded) throw new Error('update');
    expect(noticeStanding(crowded, appOnly, NOW).standing).toBe('crowded');
  });
});
