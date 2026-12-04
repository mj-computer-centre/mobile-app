import { COMMENTS_PAGE_SIZE, type CommentTarget } from '@mcc/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  acceptCommentRules,
  deleteComment,
  editComment,
  fetchCommentFeed,
  fetchCommentThread,
  fetchHiddenAuthors,
  hideCommentAuthor,
  postComment,
  replyToComment,
  reportComment,
  setCommentHidden,
  setCommentPinned,
  unhideCommentAuthor,
  type NewComment,
} from './api';

/**
 * Query keys for comments. Under 'comments', not 'catalog': they hold other people's names and
 * words, so they are never written to the on-device cache (lib/query-persister.ts). The staff
 * list keeps its keys under 'comments' too, so one invalidation refreshes every view.
 */
export const commentsKeys = {
  all: ['comments'] as const,
  feed: (target: CommentTarget, limit: number = COMMENTS_PAGE_SIZE) =>
    ['comments', 'feed', target.type, target.id, limit] as const,
  thread: (commentId: string) => ['comments', 'thread', commentId] as const,
  hiddenAuthors: ['comments', 'hidden-authors'] as const,
};

/** The comments on a video or a test. `limit` grows with "Show more"; the list stays up while it does. */
export function useCommentFeed(target: CommentTarget, limit: number, enabled = true) {
  return useQuery({
    queryKey: commentsKeys.feed(target, limit),
    queryFn: () => fetchCommentFeed(target, limit),
    enabled,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}

/** One thread by the id of any comment in it. */
export function useCommentThread(commentId: string) {
  return useQuery({
    queryKey: commentsKeys.thread(commentId),
    queryFn: () => fetchCommentThread(commentId),
    staleTime: 15_000,
  });
}

/** The people whose comments the person has hidden. */
export function useHiddenAuthors(enabled = true) {
  return useQuery({
    queryKey: commentsKeys.hiddenAuthors,
    queryFn: fetchHiddenAuthors,
    enabled,
    staleTime: 5 * 60_000,
  });
}

/** After any change, every list of comments is asked for again: the page's, a thread's, staff's. */
export function useRefreshComments(): () => Promise<void> {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: commentsKeys.all });
}

/** Everything that can be done to comments. Each change refreshes what is on screen. */
export function useCommentActions() {
  const refresh = useRefreshComments();
  return {
    post: useMutation({
      mutationFn: (comment: NewComment) => postComment(comment),
      onSuccess: refresh,
    }),
    reply: useMutation({
      mutationFn: ({ commentId, body }: { commentId: string; body: string }) =>
        replyToComment(commentId, body),
      onSuccess: refresh,
    }),
    edit: useMutation({
      mutationFn: ({ commentId, body }: { commentId: string; body: string }) =>
        editComment(commentId, body),
      onSuccess: refresh,
    }),
    remove: useMutation({ mutationFn: deleteComment, onSuccess: refresh }),
    report: useMutation({ mutationFn: reportComment, onSuccess: refresh }),
    setHidden: useMutation({
      mutationFn: ({ commentId, hidden }: { commentId: string; hidden: boolean }) =>
        setCommentHidden(commentId, hidden),
      onSuccess: refresh,
    }),
    setPinned: useMutation({
      mutationFn: ({ commentId, pinned }: { commentId: string; pinned: boolean }) =>
        setCommentPinned(commentId, pinned),
      onSuccess: refresh,
    }),
    hideAuthor: useMutation({ mutationFn: hideCommentAuthor, onSuccess: refresh }),
    unhideAuthor: useMutation({ mutationFn: unhideCommentAuthor, onSuccess: refresh }),
  };
}

export function useAcceptCommentRules() {
  return useMutation({ mutationFn: acceptCommentRules });
}
