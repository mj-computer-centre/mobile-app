import { zodResolver } from '@hookform/resolvers/zod';
import {
  EMPTY_MESSAGE_FORM,
  MESSAGE_BODY_MAX,
  MESSAGE_ON_HOME_DAYS,
  MESSAGE_TITLE_MAX,
  messageFormSchema,
  toAppError,
  type MessageFormValues,
} from '@mcc/shared';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { confirmAction } from '@/lib/platform/confirm';
import { AppText, Button, FormTextField, spacing } from '@/ui';

/**
 * Writing a message to every student. It is asked once more before it goes: a notification on
 * a phone cannot be called back.
 */
export function MessageForm({
  sending,
  error,
  onSend,
}: {
  sending: boolean;
  error: unknown;
  /** Called with the message; `reset` empties the form once it has gone. */
  onSend: (values: MessageFormValues, reset: () => void) => void;
}) {
  const { control, handleSubmit, reset } = useForm<MessageFormValues>({
    resolver: zodResolver(messageFormSchema),
    defaultValues: EMPTY_MESSAGE_FORM,
  });

  const send = handleSubmit(async (values) => {
    const ok = await confirmAction({
      title: 'Send to every student?',
      message: `“${values.title.trim()}” goes into every student’s notifications now, and to their phones. You can take it out of the app later, but not off a phone that has shown it.`,
      confirmLabel: 'Send',
    });
    if (ok) onSend(values, () => reset(EMPTY_MESSAGE_FORM));
  });

  return (
    <View style={styles.form}>
      <FormTextField
        control={control}
        name="title"
        label="Heading"
        placeholder="Holiday tomorrow"
        maxLength={MESSAGE_TITLE_MAX}
      />
      <FormTextField
        control={control}
        name="body"
        label="Message (optional)"
        placeholder="The centre is closed on 1 January. Classes start again on 2 January."
        hint={`Up to ${MESSAGE_BODY_MAX.toLocaleString('en-IN')} letters. It stays on Home for ${MESSAGE_ON_HOME_DAYS} days, and in the bell after that.`}
        multiline
        maxLength={MESSAGE_BODY_MAX}
      />
      {error ? (
        <AppText color="danger" accessibilityLiveRegion="polite">
          {toAppError(error).message}
        </AppText>
      ) : null}
      <Button
        label="Send to all students"
        icon="send-outline"
        loading={sending}
        onPress={() => void send()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
});
