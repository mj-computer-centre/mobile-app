/**
 * Messages from the centre: staff write one, and every student has it in their bell, on Home
 * while it is new, and as a notification on their phone (supabase/migrations/
 * 20261229000400_centre_messages.sql). The phone notification is sent by the `push-message`
 * edge function, whose request and answer are below.
 */
import { z } from 'zod';

/** A message as a student reads it. */
export interface CentreMessage {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  isRead: boolean;
}

/** A row of the `my_centre_messages` function. */
export interface CentreMessageRow {
  id: string;
  title: string;
  body: string;
  created_at: string;
  is_read: boolean;
}

export function toCentreMessage(row: CentreMessageRow): CentreMessage {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    createdAt: row.created_at,
    isRead: row.is_read,
  };
}

/** A message as staff see it in Admin → Messages: with what was sent to the phones. */
export interface SentMessage {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  /** Null until the phones were sent it. */
  pushedAt: string | null;
  pushSent: number;
  pushFailed: number;
}

export interface SentMessageRow {
  id: string;
  title: string;
  body: string;
  created_at: string;
  pushed_at: string | null;
  push_sent: number;
  push_failed: number;
}

export function toSentMessage(row: SentMessageRow): SentMessage {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    createdAt: row.created_at,
    pushedAt: row.pushed_at,
    pushSent: row.push_sent,
    pushFailed: row.push_failed,
  };
}

export const MESSAGE_TITLE_MAX = 80;
export const MESSAGE_BODY_MAX = 1000;

export const messageFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Write a heading')
    .max(MESSAGE_TITLE_MAX, `Keep the heading under ${MESSAGE_TITLE_MAX} characters`),
  body: z
    .string()
    .trim()
    .max(
      MESSAGE_BODY_MAX,
      `Keep the message under ${MESSAGE_BODY_MAX.toLocaleString('en-IN')} characters`,
    ),
});

export type MessageFormValues = z.infer<typeof messageFormSchema>;

export const EMPTY_MESSAGE_FORM: MessageFormValues = { title: '', body: '' };

/** How long a message stays on Home: news, not a notice. It stays in the bell after. */
export const MESSAGE_ON_HOME_DAYS = 3;

/** The messages Home shows: those from the last few days, newest first, at most `limit`. */
export function messagesForHome(
  messages: readonly CentreMessage[],
  nowMs: number,
  limit = 2,
): CentreMessage[] {
  const since = nowMs - MESSAGE_ON_HOME_DAYS * 24 * 60 * 60 * 1000;
  return messages
    .filter((message) => Date.parse(message.createdAt) >= since)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, limit);
}

/** What staff read about a message's phone notifications. */
export function pushSummary(message: Pick<SentMessage, 'pushedAt' | 'pushSent' | 'pushFailed'>): {
  text: string;
  tone: 'success' | 'warning' | 'muted';
} {
  if (message.pushedAt === null) {
    return {
      text: 'In the bell only: not sent to phones. Notifications are not set up yet.',
      tone: 'warning',
    };
  }
  if (message.pushSent === 0 && message.pushFailed === 0) {
    return {
      text: 'In the bell. No phone could be sent it: no student has the newest app with notifications on yet.',
      tone: 'muted',
    };
  }
  const sent = `Sent to ${message.pushSent.toLocaleString('en-IN')} phone${message.pushSent === 1 ? '' : 's'}`;
  return message.pushFailed > 0
    ? {
        text: `${sent}. ${message.pushFailed.toLocaleString('en-IN')} could not be reached (the app was removed, or the phone is off for a long time).`,
        tone: 'success',
      }
    : { text: `${sent}, and in everyone’s bell.`, tone: 'success' };
}

/** Contract of the `push-message` edge function. Deno cannot import this package, so the
 * function checks the same shape by hand. */
export const pushMessageRequestSchema = z.object({ messageId: z.uuid() });
export type PushMessageRequest = z.infer<typeof pushMessageRequestSchema>;

export const pushMessageResponseSchema = z.object({
  /** False when the project has no Firebase key: nothing was sent, and nothing is wrong. */
  configured: z.boolean(),
  sent: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
});
export type PushMessageResponse = z.infer<typeof pushMessageResponseSchema>;

/** What a notification on the phone carries besides its words, to open the right screen. */
export const PUSH_DATA_KIND = 'centre_message';

/** The Android notification channel the messages arrive on (made by the app). */
export const PUSH_CHANNEL_ID = 'centre-messages';
