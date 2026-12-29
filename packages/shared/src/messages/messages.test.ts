import { describe, expect, it } from 'vitest';

import {
  messageFormSchema,
  messagesForHome,
  pushMessageRequestSchema,
  pushMessageResponseSchema,
  pushSummary,
  toCentreMessage,
  type CentreMessage,
} from './messages';

const NOW = Date.parse('2026-12-30T10:00:00.000Z');
const DAY = 24 * 60 * 60 * 1000;

function message(id: string, ageMs: number, isRead = false): CentreMessage {
  return {
    id,
    title: `Message ${id}`,
    body: '',
    createdAt: new Date(NOW - ageMs).toISOString(),
    isRead,
  };
}

describe('messages from the centre', () => {
  it('maps a row', () => {
    expect(
      toCentreMessage({
        id: 'm1',
        title: 'Holiday tomorrow',
        body: 'Closed on 1 January.',
        created_at: '2026-12-30T09:00:00.000Z',
        is_read: false,
      }),
    ).toEqual({
      id: 'm1',
      title: 'Holiday tomorrow',
      body: 'Closed on 1 January.',
      createdAt: '2026-12-30T09:00:00.000Z',
      isRead: false,
    });
  });

  it('shows the newest few of the last three days on Home, read or not', () => {
    const shown = messagesForHome(
      [
        message('old', 4 * DAY),
        message('b', 2 * DAY, true),
        message('a', 60_000),
        message('c', DAY),
      ],
      NOW,
    );
    expect(shown.map((item) => item.id)).toEqual(['a', 'c']);
    expect(messagesForHome([message('old', 4 * DAY)], NOW)).toEqual([]);
  });

  it('takes a heading and up to 1,000 characters', () => {
    expect(messageFormSchema.safeParse({ title: 'Holiday', body: '' }).success).toBe(true);
    expect(messageFormSchema.safeParse({ title: '   ', body: 'x' }).success).toBe(false);
    expect(messageFormSchema.safeParse({ title: 'a'.repeat(81), body: '' }).success).toBe(false);
    expect(messageFormSchema.safeParse({ title: 'Long', body: 'a'.repeat(1001) }).success).toBe(
      false,
    );
  });

  it('tells staff what happened on the phones', () => {
    expect(pushSummary({ pushedAt: null, pushSent: 0, pushFailed: 0 }).tone).toBe('warning');
    expect(pushSummary({ pushedAt: 'x', pushSent: 0, pushFailed: 0 }).text).toContain(
      'No phone could be sent it',
    );
    expect(pushSummary({ pushedAt: 'x', pushSent: 1, pushFailed: 0 }).text).toBe(
      'Sent to 1 phone, and in everyone’s bell.',
    );
    expect(pushSummary({ pushedAt: 'x', pushSent: 1200, pushFailed: 3 }).text).toMatch(
      /^Sent to 1,200 phones\. 3 could not be reached/,
    );
  });

  it('checks what goes to the push-message function and what comes back', () => {
    expect(
      pushMessageRequestSchema.safeParse({ messageId: '00000000-0000-4000-8000-000000000001' })
        .success,
    ).toBe(true);
    expect(pushMessageRequestSchema.safeParse({ messageId: 'm1' }).success).toBe(false);
    expect(
      pushMessageResponseSchema.safeParse({ configured: false, sent: 0, failed: 0 }).success,
    ).toBe(true);
  });
});
