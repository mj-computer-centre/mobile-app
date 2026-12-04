import { commentActions, toAppError, type Comment, type CommentAction } from '@mcc/shared';

import { confirmAction, showMessage } from '@/lib/platform/confirm';
import { IconChip, ListGroup, ListRow, Sheet, type IconName, type Tone } from '@/ui';

import { useCommentActions } from '../hooks';
import { CommentComposer } from './comment-composer';

const ROWS: Record<CommentAction, { label: string; icon: IconName; tone?: Tone }> = {
  edit: { label: 'Edit', icon: 'pencil-outline' },
  pin: { label: 'Pin to the top', icon: 'pin-outline' },
  unpin: { label: 'Unpin', icon: 'pin-off-outline' },
  dismiss_reports: { label: 'Keep it, and clear its reports', icon: 'flag-off-outline' },
  hide: { label: 'Hide from students', icon: 'eye-off-outline' },
  restore: { label: 'Show to students again', icon: 'eye-outline' },
  report: { label: 'Report this comment', icon: 'flag-outline', tone: 'danger' },
  hide_author: { label: 'Hide this person’s comments', icon: 'account-off-outline' },
  delete: { label: 'Delete', icon: 'delete-outline', tone: 'danger' },
};

const snippet = (body: string) => (body.length > 80 ? `${body.slice(0, 80)}…` : body);

/**
 * The "more" menu of one comment: what this person may do to it (commentActions decides; the
 * database checks again). Anything that removes or reports asks first.
 */
export function CommentMenu({
  comment,
  viewerIsStaff,
  onClose,
  onEdit,
}: {
  /** The comment whose menu is open; null when none is. */
  comment: Comment | null;
  viewerIsStaff: boolean;
  onClose: () => void;
  onEdit: (comment: Comment) => void;
}) {
  const { setPinned, setHidden, report, hideAuthor, remove } = useCommentActions();
  if (!comment) return null;

  const onError = (error: unknown) => showMessage('That did not work', toAppError(error).message);
  const commentId = comment.id;
  const name = comment.authorName;

  const run = async (action: CommentAction) => {
    onClose();
    switch (action) {
      case 'edit':
        onEdit(comment);
        return;
      case 'pin':
      case 'unpin':
        setPinned.mutate({ commentId, pinned: action === 'pin' }, { onError });
        return;
      case 'hide':
      case 'restore':
      case 'dismiss_reports':
        setHidden.mutate({ commentId, hidden: action === 'hide' }, { onError });
        return;
      case 'report': {
        const ok = await confirmAction({
          title: 'Report this comment?',
          message:
            'The centre will look at it. When three students report a comment, it is hidden until the centre has checked it.',
          confirmLabel: 'Report',
        });
        if (!ok) return;
        report.mutate(commentId, {
          onSuccess: () => showMessage('Reported', 'Thank you. The centre will look at it.'),
          onError,
        });
        return;
      }
      case 'hide_author': {
        const ok = await confirmAction({
          title: `Hide comments from ${name}?`,
          message:
            'You will no longer see anything they write. You can show them again from “Hidden people” under the comments.',
          confirmLabel: 'Hide their comments',
        });
        if (ok) hideAuthor.mutate(commentId, { onError });
        return;
      }
      case 'delete': {
        const ok = await confirmAction({
          title: comment.isMine ? 'Delete your comment?' : `Delete this comment by ${name}?`,
          message:
            comment.parentId === null
              ? 'Its replies are deleted with it. This cannot be undone.'
              : 'This cannot be undone.',
          confirmLabel: 'Delete',
          destructive: true,
        });
        if (ok) remove.mutate(commentId, { onError });
      }
    }
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title={comment.isMine ? 'Your comment' : `Comment by ${name}`}
      description={`“${snippet(comment.body)}”`}>
      <ListGroup>
        {commentActions(comment, viewerIsStaff).map((action) => (
          <ListRow
            key={action}
            title={ROWS[action].label}
            leading={<IconChip name={ROWS[action].icon} tone={ROWS[action].tone ?? 'neutral'} />}
            onPress={() => void run(action)}
          />
        ))}
      </ListGroup>
    </Sheet>
  );
}

/** Changing the words of your own comment. */
export function EditCommentSheet({
  comment,
  onClose,
}: {
  comment: Comment | null;
  onClose: () => void;
}) {
  const { edit } = useCommentActions();
  if (!comment) return null;
  return (
    <Sheet visible onClose={onClose} title="Edit your comment" closeLabel="Cancel">
      <CommentComposer
        key={comment.id}
        label={comment.parentId === null ? 'Your comment' : 'Your reply'}
        placeholder="Write your comment"
        submitLabel="Save"
        submitIcon="check"
        autoFocus
        initialBody={comment.body}
        onSubmit={async (body) => {
          await edit.mutateAsync({ commentId: comment.id, body });
          onClose();
        }}
      />
    </Sheet>
  );
}
