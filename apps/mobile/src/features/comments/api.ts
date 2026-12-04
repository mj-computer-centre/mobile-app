import {
  toCommentFeed,
  toHiddenCommentAuthor,
  toThreadView,
  type CommentFeed,
  type CommentFeedRow,
  type CommentTarget,
  type CommentThreadRow,
  type HiddenCommentAuthor,
  type HiddenCommentAuthorRow,
  type ThreadView,
} from '@mcc/shared';

import { run, runVoid } from '@/lib/data';
import { supabase } from '@/lib/supabase';

// Every read and write goes through a database function: it adds the author's name, leaves out
// what the caller may not see, and checks every rule again (supabase/migrations/20261203*).

/** The newest `limit` threads on a video or a test, with their replies, and the totals. */
export async function fetchCommentFeed(target: CommentTarget, limit: number): Promise<CommentFeed> {
  const rows = (await run(
    supabase().rpc('comment_feed', {
      p_target_type: target.type,
      p_target_id: target.id,
      p_limit: limit,
    }),
  )) as unknown as CommentFeedRow[];
  return toCommentFeed(rows);
}

/** One thread, from any comment in it. Null when it is gone or not for this person. */
export async function fetchCommentThread(commentId: string): Promise<ThreadView | null> {
  const rows = (await run(
    supabase().rpc('comment_thread', { p_comment_id: commentId }),
  )) as unknown as CommentThreadRow[];
  return toThreadView(rows);
}

export interface NewComment {
  target: CommentTarget;
  body: string;
  /** "Ask the teacher privately". */
  isPrivate: boolean;
  /** The course the video was opened in, so a notification can open it there again. */
  courseId?: string | undefined;
}

export async function postComment({
  target,
  body,
  isPrivate,
  courseId,
}: NewComment): Promise<void> {
  await run(
    supabase().rpc('post_comment', {
      p_target_type: target.type,
      p_target_id: target.id,
      p_body: body,
      p_is_private: isPrivate,
      ...(courseId ? { p_course_id: courseId } : {}),
    }),
  );
}

/** A reply in the thread of `commentId` (a reply to a reply joins the same thread). */
export async function replyToComment(commentId: string, body: string): Promise<void> {
  await run(supabase().rpc('reply_to_comment', { p_comment_id: commentId, p_body: body }));
}

export async function editComment(commentId: string, body: string): Promise<void> {
  await runVoid(supabase().rpc('edit_comment', { p_comment_id: commentId, p_body: body }));
}

export async function deleteComment(commentId: string): Promise<void> {
  await runVoid(supabase().rpc('delete_comment', { p_comment_id: commentId }));
}

export async function reportComment(commentId: string): Promise<void> {
  await runVoid(supabase().rpc('report_comment', { p_comment_id: commentId }));
}

/** Staff: hide a comment, or show it again. Either way its reports are settled. */
export async function setCommentHidden(commentId: string, hidden: boolean): Promise<void> {
  await runVoid(
    supabase().rpc('set_comment_hidden', { p_comment_id: commentId, p_hidden: hidden }),
  );
}

export async function setCommentPinned(commentId: string, pinned: boolean): Promise<void> {
  await runVoid(
    supabase().rpc('set_comment_pinned', { p_comment_id: commentId, p_pinned: pinned }),
  );
}

/** "I agree" on the comment rules, asked before a student's first comment. */
export async function acceptCommentRules(): Promise<void> {
  await runVoid(supabase().rpc('accept_comment_rules'));
}

/** Stop seeing everything the author of this comment writes. */
export async function hideCommentAuthor(commentId: string): Promise<void> {
  await runVoid(supabase().rpc('hide_comment_author', { p_comment_id: commentId }));
}

export async function fetchHiddenAuthors(): Promise<HiddenCommentAuthor[]> {
  const rows = (await run(
    supabase().rpc('my_hidden_comment_authors'),
  )) as unknown as HiddenCommentAuthorRow[];
  return rows.map(toHiddenCommentAuthor);
}

export async function unhideCommentAuthor(blockId: string): Promise<void> {
  await runVoid(supabase().rpc('unhide_comment_author', { p_block_id: blockId }));
}
