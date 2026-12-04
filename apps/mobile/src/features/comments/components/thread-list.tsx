import { commentActions, type Comment, type CommentThread } from '@mcc/shared';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useStaffRole } from '@/features/auth';
import { AppText, Badge, Icon, ListGroup, spacing, useTheme } from '@/ui';

import { useCommentActions } from '../hooks';
import { CommentCard } from './comment-card';
import { CommentComposer } from './comment-composer';
import { CommentMenu, EditCommentSheet } from './comment-menu';

const replies = (count: number) => `${count} repl${count === 1 ? 'y' : 'ies'}`;

/**
 * Threads on one surface: each comment with its replies folded under "View 3 replies", as on
 * YouTube, and a reply box that opens under the thread. One menu and one edit sheet serve
 * every comment in the list.
 */
export function ThreadList({
  threads,
  now,
  focusCommentId,
  startOpen = false,
}: {
  threads: CommentThread[];
  /** When the list was opened, for "2 hours ago". */
  now: number;
  /** The comment a notification was about: its thread opens, and it is picked out. */
  focusCommentId?: string | undefined;
  /** Replies shown and the reply box ready: for a thread opened by itself. */
  startOpen?: boolean;
}) {
  const viewerIsStaff = useStaffRole() !== null;
  const [menuFor, setMenuFor] = useState<Comment | null>(null);
  const [editing, setEditing] = useState<Comment | null>(null);

  return (
    <>
      <ListGroup>
        {threads.map((thread) => (
          <ThreadBlock
            key={thread.comment.id}
            thread={thread}
            now={now}
            viewerIsStaff={viewerIsStaff}
            focusCommentId={focusCommentId}
            startOpen={startOpen}
            onMore={setMenuFor}
          />
        ))}
      </ListGroup>
      <CommentMenu
        comment={menuFor}
        viewerIsStaff={viewerIsStaff}
        onClose={() => setMenuFor(null)}
        onEdit={setEditing}
      />
      <EditCommentSheet comment={editing} onClose={() => setEditing(null)} />
    </>
  );
}

function ThreadBlock({
  thread,
  now,
  viewerIsStaff,
  focusCommentId,
  startOpen,
  onMore,
}: {
  thread: CommentThread;
  now: number;
  viewerIsStaff: boolean;
  focusCommentId: string | undefined;
  startOpen: boolean;
  onMore: (comment: Comment) => void;
}) {
  const { colors } = useTheme();
  const { reply } = useCommentActions();
  // A hidden thread takes no more replies from students, its author included.
  const canReply = viewerIsStaff || !thread.comment.isHidden;
  const holdsFocus =
    focusCommentId !== undefined && thread.replies.some((item) => item.id === focusCommentId);
  const [expanded, setExpanded] = useState(startOpen || holdsFocus);
  const [replying, setReplying] = useState(startOpen && canReply);
  const count = thread.replies.length;

  const startReply = canReply
    ? () => {
        setExpanded(true);
        setReplying(true);
      }
    : undefined;
  const more = (comment: Comment) =>
    commentActions(comment, viewerIsStaff).length > 0 ? () => onMore(comment) : undefined;

  return (
    <View>
      <CommentCard
        comment={thread.comment}
        now={now}
        viewerIsStaff={viewerIsStaff}
        highlighted={thread.comment.id === focusCommentId}
        onReply={startReply}
        onMore={more(thread.comment)}
      />

      {count > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${expanded ? 'Hide' : 'View'} ${replies(count)}${
            thread.staffReplied ? '. The centre replied' : ''
          }`}
          accessibilityState={{ expanded }}
          hitSlop={4}
          onPress={() => setExpanded(!expanded)}
          style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}>
          <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color="primary" />
          <AppText variant="label" color="primary">
            {expanded ? `Hide ${replies(count)}` : `View ${replies(count)}`}
          </AppText>
          {thread.staffReplied && !expanded ? (
            // A badge keeps to the top of its box; the box sits on the row's middle line.
            <View>
              <Badge label="Centre replied" tone="primary" icon="shield-check-outline" />
            </View>
          ) : null}
        </Pressable>
      ) : null}

      {expanded
        ? thread.replies.map((item) => (
            <CommentCard
              key={item.id}
              comment={item}
              now={now}
              viewerIsStaff={viewerIsStaff}
              isReply
              highlighted={item.id === focusCommentId}
              onReply={startReply}
              onMore={more(item)}
            />
          ))
        : null}

      {replying ? (
        <View style={[styles.replyBox, { borderLeftColor: colors.border }]}>
          <CommentComposer
            label={viewerIsStaff ? 'Reply as the centre' : 'Your reply'}
            placeholder={`Reply to ${thread.comment.authorName}`}
            submitLabel="Reply"
            // A thread opened by itself keeps its reply box; do not pull the keyboard up at once.
            autoFocus={!startOpen}
            onSubmit={async (body) => {
              await reply.mutateAsync({ commentId: thread.comment.id, body });
              setExpanded(true);
              if (!startOpen) setReplying(false);
            }}
            onCancel={startOpen ? undefined : () => setReplying(false)}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    minHeight: 36,
    marginLeft: spacing.lg + 38 + spacing.md - 4,
    marginBottom: spacing.xs,
    paddingRight: spacing.sm,
  },
  pressed: { opacity: 0.6 },
  replyBox: {
    marginLeft: spacing.lg + 38 + spacing.md,
    marginRight: spacing.lg,
    marginBottom: spacing.lg,
    marginTop: spacing.xs,
    paddingLeft: spacing.md,
    borderLeftWidth: 2,
  },
});
