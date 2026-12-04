import { describe, expect, it } from 'vitest';

import {
  notificationTitle,
  toAppNotification,
  unreadCount,
  type NotificationRow,
} from './notifications';

function row(overrides: Partial<NotificationRow> = {}): NotificationRow {
  return {
    id: 'n1',
    kind: 'comment_reply',
    created_at: '2026-12-03T10:00:00.000Z',
    read_at: null,
    comment_id: 'c2',
    thread_id: 'c1',
    actor_name: 'Ravi Kumar',
    actor_is_staff: false,
    target_type: 'lesson',
    target_id: 'l1',
    target_title: 'Mail merge',
    snippet: 'Open the Mailings tab.',
    is_private: false,
    is_reply_to_me: true,
    ...overrides,
  };
}

const title = (overrides: Partial<NotificationRow> = {}) =>
  notificationTitle(toAppNotification(row(overrides)));

describe('toAppNotification', () => {
  it('maps the row', () => {
    expect(toAppNotification(row())).toMatchObject({
      kind: 'comment_reply',
      readAt: null,
      commentId: 'c2',
      threadId: 'c1',
      targetType: 'lesson',
      snippet: 'Open the Mailings tab.',
    });
  });

  it('keeps a kind this build does not know, as "other"', () => {
    expect(toAppNotification(row({ kind: 'test_opened' })).kind).toBe('other');
    expect(title({ kind: 'test_opened' })).toBe('Something new on Mail merge');
  });
});

describe('notificationTitle', () => {
  it('tells staff about a student’s comment or private doubt', () => {
    expect(title({ kind: 'comment_new', actor_name: 'Asha Kumari' })).toBe(
      'Asha Kumari commented on Mail merge',
    );
    expect(title({ kind: 'comment_new', actor_name: 'Asha Kumari', is_private: true })).toBe(
      'Asha Kumari asked privately on Mail merge',
    );
  });

  it('tells a student who replied to their comment, marking the centre', () => {
    expect(title()).toBe('Ravi Kumar replied to your comment on Mail merge');
    expect(title({ actor_name: 'Sumeru Mishra', actor_is_staff: true })).toBe(
      'Sumeru Mishra (Centre) replied to your comment on Mail merge',
    );
    expect(title({ actor_name: 'Sumeru Mishra', actor_is_staff: true, is_private: true })).toBe(
      'Sumeru Mishra (Centre) replied to your private doubt on Mail merge',
    );
  });

  it('tells the others in a discussion that the centre answered, and staff that a student replied', () => {
    expect(
      title({ actor_name: 'Sumeru Mishra', actor_is_staff: true, is_reply_to_me: false }),
    ).toBe('Sumeru Mishra (Centre) replied in a discussion you joined on Mail merge');
    expect(title({ is_reply_to_me: false })).toBe('Ravi Kumar replied on Mail merge');
  });

  it('tells staff whose comment was reported', () => {
    expect(title({ kind: 'comment_reported', actor_name: 'Sunil Das', target_type: 'test' })).toBe(
      'A comment by Sunil Das on Mail merge was reported',
    );
  });

  it('leaves out the place when it has no name', () => {
    expect(title({ target_title: '' })).toBe('Ravi Kumar replied to your comment');
  });
});

describe('unreadCount', () => {
  it('counts the unread ones', () => {
    const list = [row(), row({ id: 'n2', read_at: '2026-12-03T11:00:00.000Z' }), row({ id: 'n3' })];
    expect(unreadCount(list.map(toAppNotification))).toBe(2);
  });
});
