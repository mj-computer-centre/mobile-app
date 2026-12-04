/**
 * Comments under videos and tests, as the app shows them. The database decides who sees what
 * (comment_feed, comment_thread); this turns its flat rows into threads and says which actions
 * a comment offers to the person looking at it.
 */

export type CommentTargetType = 'lesson' | 'test';

/** What a comment is on: a video (a row of `lessons`) or a test. */
export interface CommentTarget {
  type: CommentTargetType;
  id: string;
}

export const MAX_COMMENT_LENGTH = 1000;
/** Threads fetched at a time; "Show more" asks for this many more. */
export const COMMENTS_PAGE_SIZE = 30;

/**
 * The comment rules a student accepts before their first comment, and the privacy page shows.
 * Google Play asks every app where people post to state what is not allowed.
 */
export const COMMENT_RULES: readonly string[] = [
  'Be kind and respectful. No abuse, threats, bullying, or hate about anyone’s religion, caste, gender or place.',
  'Keep to the lesson or the test. No advertisements, spam or links to other things.',
  'Nothing indecent, violent or against the law.',
  'Do not share phone numbers, addresses or other personal details: yours or anyone else’s.',
  'Do not give away the answers to a test that others can still take.',
];
export const COMMENT_RULES_NOTE =
  'The centre can hide or delete a comment and remove the account of anyone who breaks these rules. You can report a comment, or hide everything one person writes.';

export interface Comment {
  id: string;
  /** Null for a comment; the comment it sits under for a reply. */
  parentId: string | null;
  body: string;
  createdAt: string;
  editedAt: string | null;
  authorName: string;
  /** Written by the centre's staff: shown with a "Centre" badge. */
  authorIsStaff: boolean;
  isMine: boolean;
  /** Asked privately: only the author and staff see the thread. */
  isPrivate: boolean;
  /** Hidden by staff or by reports. Only its author and staff still get it. */
  isHidden: boolean;
  isPinned: boolean;
  reportedByMe: boolean;
  /** Reports staff have not looked at. Always 0 for students. */
  openReports: number;
  /** The author's id, for staff only (to open the student's page). */
  userId: string | null;
}

/** A comment with its replies, oldest reply first. */
export interface CommentThread {
  comment: Comment;
  replies: Comment[];
  /** Someone from the centre has replied. */
  staffReplied: boolean;
}

export interface CommentFeed {
  threads: CommentThread[];
  /** Every thread the person may see here, for "Show more". */
  threadTotal: number;
  /** Every comment and reply the person may see here, for the heading. */
  commentTotal: number;
}

/** One thread opened by itself (from a notification, or the staff list), and what it is on. */
export interface ThreadView {
  thread: CommentThread;
  target: CommentTarget;
  targetTitle: string;
  /** The course to open a video in. Null for a test, or when that course is gone. */
  courseId: string | null;
}

/** The columns every reading function returns for a comment. */
export interface CommentRow {
  id: string;
  parent_id: string | null;
  body: string;
  created_at: string;
  edited_at: string | null;
  author_name: string;
  author_is_staff: boolean;
  is_mine: boolean;
  is_private: boolean;
  is_hidden: boolean;
  is_pinned: boolean;
  reported_by_me: boolean;
  open_reports: number;
  user_id: string | null;
}

/** A row of the `comment_feed` function. */
export interface CommentFeedRow extends CommentRow {
  thread_total: number;
  comment_total: number;
}

/** A row of the `comment_thread` function. */
export interface CommentThreadRow extends CommentRow {
  target_type: string;
  target_id: string;
  target_title: string;
  course_id: string | null;
}

export function toComment(row: CommentRow): Comment {
  return {
    id: row.id,
    parentId: row.parent_id,
    body: row.body,
    createdAt: row.created_at,
    editedAt: row.edited_at,
    authorName: row.author_name,
    authorIsStaff: row.author_is_staff,
    isMine: row.is_mine,
    isPrivate: row.is_private,
    isHidden: row.is_hidden,
    isPinned: row.is_pinned,
    reportedByMe: row.reported_by_me,
    openReports: row.open_reports,
    userId: row.user_id,
  };
}

/**
 * Flat rows into threads: pinned comments first, then the newest; replies under their comment,
 * oldest first, as a conversation reads. A reply whose comment is not among the rows is dropped.
 */
export function groupThreads(rows: readonly CommentRow[]): CommentThread[] {
  const threads = new Map<string, CommentThread>();
  for (const row of rows) {
    if (row.parent_id === null) {
      threads.set(row.id, { comment: toComment(row), replies: [], staffReplied: false });
    }
  }
  for (const row of rows) {
    const thread = row.parent_id === null ? undefined : threads.get(row.parent_id);
    if (!thread) continue;
    thread.replies.push(toComment(row));
    if (row.author_is_staff) thread.staffReplied = true;
  }
  const time = (comment: Comment) => Date.parse(comment.createdAt);
  for (const thread of threads.values()) {
    thread.replies.sort((a, b) => time(a) - time(b));
  }
  return [...threads.values()].sort(
    (a, b) =>
      Number(b.comment.isPinned) - Number(a.comment.isPinned) || time(b.comment) - time(a.comment),
  );
}

export function toCommentFeed(rows: readonly CommentFeedRow[]): CommentFeed {
  return {
    threads: groupThreads(rows),
    threadTotal: rows[0]?.thread_total ?? 0,
    commentTotal: rows[0]?.comment_total ?? 0,
  };
}

/** Null when the database returned nothing: the thread is gone, or not for this person. */
export function toThreadView(rows: readonly CommentThreadRow[]): ThreadView | null {
  const thread = groupThreads(rows)[0];
  const first = rows[0];
  if (!thread || !first) return null;
  return {
    thread,
    target: { type: first.target_type === 'test' ? 'test' : 'lesson', id: first.target_id },
    targetTitle: first.target_title,
    courseId: first.course_id,
  };
}

/** What can be done to a comment, in the order a menu lists it. */
export type CommentAction =
  | 'edit'
  | 'pin'
  | 'unpin'
  | 'dismiss_reports'
  | 'hide'
  | 'restore'
  | 'report'
  | 'hide_author'
  | 'delete';

/**
 * The actions a comment offers the person looking at it. The database enforces every one of
 * them again; this only keeps the menu to what will work.
 * - Everyone: edit and delete their own.
 * - Students: report someone else's comment (once), or hide everything that person writes.
 *   Never the centre's.
 * - Staff: pin a public comment, hide or restore any, settle its reports, delete any.
 */
export function commentActions(comment: Comment, viewerIsStaff: boolean): CommentAction[] {
  const actions: CommentAction[] = [];
  if (comment.isMine) actions.push('edit');
  if (viewerIsStaff) {
    if (comment.isPinned) actions.push('unpin');
    else if (comment.parentId === null && !comment.isPrivate && !comment.isHidden) {
      actions.push('pin');
    }
    if (comment.isHidden) actions.push('restore');
    else {
      if (comment.openReports > 0) actions.push('dismiss_reports');
      actions.push('hide');
    }
  } else if (!comment.isMine && !comment.authorIsStaff) {
    if (!comment.reportedByMe) actions.push('report');
    actions.push('hide_author');
  }
  if (comment.isMine || viewerIsStaff) actions.push('delete');
  return actions;
}

/** Someone whose comments the person has hidden. `id` undoes it; it is not a user id. */
export interface HiddenCommentAuthor {
  id: string;
  name: string;
  hiddenAt: string;
}

export interface HiddenCommentAuthorRow {
  id: string;
  full_name: string;
  hidden_at: string;
}

export function toHiddenCommentAuthor(row: HiddenCommentAuthorRow): HiddenCommentAuthor {
  return { id: row.id, name: row.full_name, hiddenAt: row.hidden_at };
}

// The staff list ---------------------------------------------------------------------------

export type AdminCommentFilter = 'unanswered' | 'reported' | 'private' | 'all';

/** A thread in the staff list: its first comment, where it is, and what needs doing. */
export interface AdminCommentThread {
  id: string;
  body: string;
  createdAt: string;
  lastActivityAt: string;
  authorName: string;
  authorIsStaff: boolean;
  userId: string;
  target: CommentTarget;
  targetTitle: string;
  isPrivate: boolean;
  isHidden: boolean;
  isPinned: boolean;
  replyCount: number;
  staffReplied: boolean;
  /** Reports in the thread (the comment and its replies) staff have not looked at. */
  openReports: number;
}

/** A row of the `admin_comment_threads` function. */
export interface AdminCommentThreadRow {
  id: string;
  body: string;
  created_at: string;
  last_activity_at: string;
  author_name: string;
  author_is_staff: boolean;
  user_id: string;
  target_type: string;
  target_id: string;
  target_title: string;
  is_private: boolean;
  is_hidden: boolean;
  is_pinned: boolean;
  reply_count: number;
  staff_replied: boolean;
  open_reports: number;
}

export function toAdminCommentThread(row: AdminCommentThreadRow): AdminCommentThread {
  return {
    id: row.id,
    body: row.body,
    createdAt: row.created_at,
    lastActivityAt: row.last_activity_at,
    authorName: row.author_name,
    authorIsStaff: row.author_is_staff,
    userId: row.user_id,
    target: { type: row.target_type === 'test' ? 'test' : 'lesson', id: row.target_id },
    targetTitle: row.target_title,
    isPrivate: row.is_private,
    isHidden: row.is_hidden,
    isPinned: row.is_pinned,
    replyCount: row.reply_count,
    staffReplied: row.staff_replied,
    openReports: row.open_reports,
  };
}

/** How many threads wait for the centre: no reply yet, and reports to look at. */
export interface AdminCommentCounts {
  unanswered: number;
  reported: number;
}
