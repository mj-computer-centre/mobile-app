import { describe, expect, it } from 'vitest';

import { commentFormSchema } from '../schemas/comment';
import {
  commentActions,
  groupThreads,
  toAdminCommentThread,
  toCommentFeed,
  toThreadView,
  type Comment,
  type CommentRow,
} from './comments';

const at = (minute: number) => new Date(Date.UTC(2026, 11, 3, 10, minute)).toISOString();

function row(id: string, overrides: Partial<CommentRow> = {}): CommentRow {
  return {
    id,
    parent_id: null,
    body: `Comment ${id}`,
    created_at: at(0),
    edited_at: null,
    author_name: 'Asha Kumari',
    author_is_staff: false,
    is_mine: false,
    is_private: false,
    is_hidden: false,
    is_pinned: false,
    reported_by_me: false,
    open_reports: 0,
    user_id: null,
    ...overrides,
  };
}

describe('groupThreads', () => {
  it('puts pinned comments first, then the newest, with replies oldest first', () => {
    const threads = groupThreads([
      row('old', { created_at: at(1) }),
      row('r2', { parent_id: 'old', created_at: at(9) }),
      row('new', { created_at: at(5) }),
      row('r1', { parent_id: 'old', created_at: at(3) }),
      row('pinned', { created_at: at(0), is_pinned: true }),
    ]);
    expect(threads.map((thread) => thread.comment.id)).toEqual(['pinned', 'new', 'old']);
    expect(threads[2]?.replies.map((reply) => reply.id)).toEqual(['r1', 'r2']);
  });

  it('says when the centre has replied', () => {
    const [answered, waiting] = groupThreads([
      row('a', { created_at: at(2) }),
      row('a1', { parent_id: 'a', author_is_staff: true, author_name: 'Sumeru Mishra' }),
      row('b', { created_at: at(1) }),
      row('b1', { parent_id: 'b' }),
    ]);
    expect([answered?.staffReplied, waiting?.staffReplied]).toEqual([true, false]);
  });

  it('drops a reply whose comment is not there', () => {
    const threads = groupThreads([row('a'), row('lost', { parent_id: 'gone' })]);
    expect(threads).toHaveLength(1);
    expect(threads[0]?.replies).toEqual([]);
  });
});

describe('toCommentFeed', () => {
  it('carries the totals the database counted', () => {
    const feed = toCommentFeed([
      { ...row('a'), thread_total: 12, comment_total: 30 },
      { ...row('a1', { parent_id: 'a' }), thread_total: 12, comment_total: 30 },
    ]);
    expect([feed.threads.length, feed.threadTotal, feed.commentTotal]).toEqual([1, 12, 30]);
  });

  it('is empty when nothing came back', () => {
    expect(toCommentFeed([])).toEqual({ threads: [], threadTotal: 0, commentTotal: 0 });
  });
});

describe('toThreadView', () => {
  const context = {
    target_type: 'lesson',
    target_id: 'l1',
    target_title: 'Mail merge',
    course_id: 'c1',
  };

  it('gives the thread and what it is on', () => {
    const view = toThreadView([
      { ...row('a1', { parent_id: 'a', created_at: at(4) }), ...context },
      { ...row('a'), ...context },
    ]);
    expect(view).toMatchObject({
      target: { type: 'lesson', id: 'l1' },
      targetTitle: 'Mail merge',
      courseId: 'c1',
    });
    expect(view?.thread.comment.id).toBe('a');
    expect(view?.thread.replies.map((reply) => reply.id)).toEqual(['a1']);
  });

  it('is null when the thread is gone or not for this person', () => {
    expect(toThreadView([])).toBeNull();
  });
});

describe('commentActions', () => {
  const comment = (overrides: Partial<CommentRow> = {}): Comment =>
    groupThreads([row('a', overrides)])[0]?.comment as Comment;

  it('lets an author edit and delete their own comment, and nothing else', () => {
    expect(commentActions(comment({ is_mine: true }), false)).toEqual(['edit', 'delete']);
  });

  it('lets a student report someone else’s comment once, or hide that person', () => {
    expect(commentActions(comment(), false)).toEqual(['report', 'hide_author']);
    expect(commentActions(comment({ reported_by_me: true }), false)).toEqual(['hide_author']);
  });

  it('offers a student nothing on a comment from the centre', () => {
    expect(commentActions(comment({ author_is_staff: true }), false)).toEqual([]);
  });

  it('lets staff pin a public comment, hide it and delete it', () => {
    expect(commentActions(comment(), true)).toEqual(['pin', 'hide', 'delete']);
    expect(commentActions(comment({ is_pinned: true }), true)).toEqual(['unpin', 'hide', 'delete']);
  });

  it('does not offer staff a pin on a reply, a private doubt or a hidden comment', () => {
    expect(commentActions(comment({ is_private: true }), true)).toEqual(['hide', 'delete']);
    expect(commentActions(comment({ is_hidden: true }), true)).toEqual(['restore', 'delete']);
    const reply = groupThreads([row('a'), row('a1', { parent_id: 'a' })])[0]?.replies[0];
    expect(commentActions(reply as Comment, true)).toEqual(['hide', 'delete']);
  });

  it('lets staff settle the reports of a comment they leave showing', () => {
    expect(commentActions(comment({ open_reports: 2 }), true)).toEqual([
      'pin',
      'dismiss_reports',
      'hide',
      'delete',
    ]);
  });

  it('lets staff edit only what they wrote themselves', () => {
    expect(commentActions(comment({ is_mine: true, author_is_staff: true }), true)).toContain(
      'edit',
    );
    expect(commentActions(comment(), true)).not.toContain('edit');
  });
});

describe('toAdminCommentThread', () => {
  it('maps the staff list row', () => {
    expect(
      toAdminCommentThread({
        id: 'a',
        body: 'How do I start a mail merge?',
        created_at: at(0),
        last_activity_at: at(8),
        author_name: 'Asha Kumari',
        author_is_staff: false,
        user_id: 'u1',
        target_type: 'test',
        target_id: 't1',
        target_title: 'Unit test',
        is_private: true,
        is_hidden: false,
        is_pinned: false,
        reply_count: 2,
        staff_replied: false,
        open_reports: 1,
      }),
    ).toMatchObject({
      target: { type: 'test', id: 't1' },
      targetTitle: 'Unit test',
      isPrivate: true,
      replyCount: 2,
      openReports: 1,
      lastActivityAt: at(8),
    });
  });
});

describe('commentFormSchema', () => {
  it('needs some words, and at most 1,000 characters', () => {
    expect(commentFormSchema.safeParse({ body: ' \n ' }).success).toBe(false);
    expect(commentFormSchema.safeParse({ body: 'a'.repeat(1001) }).success).toBe(false);
    expect(commentFormSchema.parse({ body: '  A doubt  ' })).toEqual({ body: 'A doubt' });
  });
});
