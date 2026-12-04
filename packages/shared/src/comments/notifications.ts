/**
 * What the bell shows. Each notification is about one comment, for one person, and stays
 * unread until they open it. The database decides who is told (private.notify_comment).
 */
import type { CommentTargetType } from './comments';

export type NotificationKind = 'comment_new' | 'comment_reply' | 'comment_reported';

export interface AppNotification {
  id: string;
  /** A kind this build does not know (from a newer server) is shown with a plain line. */
  kind: NotificationKind | 'other';
  createdAt: string;
  /** Null while unread. */
  readAt: string | null;
  /** The comment it is about, to pick it out in the thread. */
  commentId: string;
  /** The thread opening the notification shows. */
  threadId: string;
  /** Who wrote the comment. */
  actorName: string;
  actorIsStaff: boolean;
  targetType: CommentTargetType;
  targetTitle: string;
  /** The start of the comment. */
  snippet: string;
  isPrivate: boolean;
  /** The reply answers this person's own comment. */
  isReplyToMe: boolean;
}

/** A row of the `my_notifications` function. */
export interface NotificationRow {
  id: string;
  kind: string;
  created_at: string;
  read_at: string | null;
  comment_id: string;
  thread_id: string;
  actor_name: string;
  actor_is_staff: boolean;
  target_type: string;
  target_id: string;
  target_title: string;
  snippet: string;
  is_private: boolean;
  is_reply_to_me: boolean;
}

const KINDS: readonly string[] = ['comment_new', 'comment_reply', 'comment_reported'];

export function toAppNotification(row: NotificationRow): AppNotification {
  return {
    id: row.id,
    kind: KINDS.includes(row.kind) ? (row.kind as NotificationKind) : 'other',
    createdAt: row.created_at,
    readAt: row.read_at,
    commentId: row.comment_id,
    threadId: row.thread_id,
    actorName: row.actor_name,
    actorIsStaff: row.actor_is_staff,
    targetType: row.target_type === 'test' ? 'test' : 'lesson',
    targetTitle: row.target_title,
    snippet: row.snippet,
    isPrivate: row.is_private,
    isReplyToMe: row.is_reply_to_me,
  };
}

/**
 * The line that says what happened: "Asha Kumari asked privately on Mail merge", "Sumeru Mishra
 * (Centre) replied to your comment on Mail merge". The comment's own words follow as the snippet.
 */
export function notificationTitle(notification: AppNotification): string {
  const { actorName, actorIsStaff, isPrivate, isReplyToMe } = notification;
  const who = actorIsStaff ? `${actorName} (Centre)` : actorName;
  const where = notification.targetTitle ? ` on ${notification.targetTitle}` : '';
  switch (notification.kind) {
    case 'comment_new':
      return isPrivate ? `${who} asked privately${where}` : `${who} commented${where}`;
    case 'comment_reply':
      if (isReplyToMe) {
        return `${who} replied to your ${isPrivate ? 'private doubt' : 'comment'}${where}`;
      }
      // Staff hear of every student's reply; a student hears of the centre's answer in a
      // discussion they wrote in.
      return actorIsStaff
        ? `${who} replied in a discussion you joined${where}`
        : `${who} replied${where}`;
    case 'comment_reported':
      return `A comment by ${actorName}${where} was reported`;
    default:
      return `Something new${where}`;
  }
}

/** How many of a list are unread. The bell's own number comes from the database. */
export function unreadCount(notifications: readonly AppNotification[]): number {
  return notifications.filter((notification) => notification.readAt === null).length;
}
