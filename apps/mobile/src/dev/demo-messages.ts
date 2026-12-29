// Messages from the centre for the dev-bypass mode (see src/lib/dev-bypass.ts): one sent this
// morning, unread, and one from two days ago, read; and the same two as staff see them, one
// sent to phones and one before notifications were set up. Development only.
import type { CentreMessage, SentMessage } from '@mcc/shared';
import type { QueryKey } from '@tanstack/react-query';

import { adminKeys } from '@/features/admin';
import { notificationsKeys } from '@/features/notifications';

import { demoId } from './demo-content';

const HOUR = 60 * 60 * 1000;

export function seedDemoMessages(
  set: (key: QueryKey, data: unknown) => void,
  staff: boolean,
  now: number,
): void {
  const messages: CentreMessage[] = [
    {
      id: demoId(971),
      title: 'Holiday on 1 January',
      body: 'The centre is closed on New Year’s Day. Classes start again on 2 January at the usual time. Happy New Year!',
      createdAt: new Date(now - 2 * HOUR).toISOString(),
      isRead: false,
    },
    {
      id: demoId(972),
      title: 'Typing test on Saturday',
      body: 'A speed quiz on shortcuts opens on Saturday at 10 am, 30 seconds a question.',
      createdAt: new Date(now - 50 * HOUR).toISOString(),
      isRead: true,
    },
  ];
  set(notificationsKeys.messages, messages);
  set(notificationsKeys.unreadMessages, messages.filter((message) => !message.isRead).length);
  if (!staff) return;
  const sent: SentMessage[] = messages.map((message, index) => ({
    id: message.id,
    title: message.title,
    body: message.body,
    createdAt: message.createdAt,
    pushedAt: index === 0 ? message.createdAt : null,
    pushSent: index === 0 ? 214 : 0,
    pushFailed: index === 0 ? 3 : 0,
  }));
  set(adminKeys.messages, sent);
}
