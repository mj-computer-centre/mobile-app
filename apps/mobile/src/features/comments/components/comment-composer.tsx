import { commentFormSchema, MAX_COMMENT_LENGTH, toAppError } from '@mcc/shared';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, spacing, SwitchRow, TextField, type IconName } from '@/ui';

import { useAcceptCommentRules } from '../hooks';
import { CommentRulesSheet } from './comment-rules-sheet';

/** The count shows once the comment is long enough for the limit to matter. */
const COUNT_FROM = MAX_COMMENT_LENGTH - 200;

/**
 * Where a comment, a reply or an edit is typed. It handles the two things every way of posting
 * shares: the comment rules (shown when the database says they have not been accepted yet, then
 * the comment is sent again) and what went wrong, in words.
 */
export function CommentComposer({
  label,
  placeholder,
  submitLabel,
  submitIcon = 'send-outline',
  allowPrivate = false,
  autoFocus = false,
  initialBody = '',
  onSubmit,
  onCancel,
}: {
  label: string;
  placeholder: string;
  submitLabel: string;
  submitIcon?: IconName;
  /** Offers "Ask the teacher privately": for a student's new comment only. */
  allowPrivate?: boolean;
  autoFocus?: boolean;
  initialBody?: string;
  /** Sends it. Throws when the database refuses; the composer shows why. */
  onSubmit: (body: string, isPrivate: boolean) => Promise<void>;
  onCancel?: (() => void) | undefined;
}) {
  const [body, setBody] = useState(initialBody);
  const [isPrivate, setIsPrivate] = useState(false);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const accept = useAcceptCommentRules();

  const send = async () => {
    const parsed = commentFormSchema.safeParse({ body });
    if (!parsed.success) {
      setProblem(parsed.error.issues[0]?.message ?? 'Check your comment.');
      return;
    }
    setSending(true);
    setProblem(null);
    try {
      await onSubmit(parsed.data.body, isPrivate);
      setBody('');
      setIsPrivate(false);
    } catch (error) {
      const appError = toAppError(error);
      if (appError.code === 'comment_rules_required') setRulesOpen(true);
      else setProblem(appError.message);
    } finally {
      setSending(false);
    }
  };

  const agree = async () => {
    try {
      await accept.mutateAsync();
    } catch (error) {
      setRulesOpen(false);
      setProblem(toAppError(error).message);
      return;
    }
    setRulesOpen(false);
    await send();
  };

  return (
    <View style={styles.composer}>
      <TextField
        label={label}
        placeholder={placeholder}
        multiline
        autoFocus={autoFocus}
        maxLength={MAX_COMMENT_LENGTH}
        value={body}
        onChangeText={(text) => {
          setBody(text);
          if (problem) setProblem(null);
        }}
        error={problem ?? undefined}
        {...(body.length >= COUNT_FROM
          ? { hint: `${body.length} of ${MAX_COMMENT_LENGTH} characters` }
          : {})}
      />
      {allowPrivate ? (
        <SwitchRow
          label="Ask the teacher privately"
          description="Only you and the centre’s staff will see it and the replies."
          value={isPrivate}
          onValueChange={setIsPrivate}
        />
      ) : null}
      <View style={styles.keys}>
        <Button
          label={isPrivate ? 'Send privately' : submitLabel}
          icon={isPrivate ? 'lock-outline' : submitIcon}
          compact
          loading={sending}
          disabled={body.trim() === ''}
          onPress={() => void send()}
        />
        {onCancel ? <Button label="Cancel" variant="ghost" compact onPress={onCancel} /> : null}
      </View>
      {allowPrivate ? (
        <AppText variant="caption" color="textMuted">
          {isPrivate
            ? 'A private doubt is not shown to other students.'
            : 'Other students see your name and your comment.'}
        </AppText>
      ) : null}

      <CommentRulesSheet
        visible={rulesOpen}
        agreeing={accept.isPending || sending}
        onAgree={() => void agree()}
        onClose={() => setRulesOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  composer: { gap: spacing.md },
  keys: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
});
