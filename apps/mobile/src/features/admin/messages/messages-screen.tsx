import { pushSummary, toAppError, type MessageFormValues, type SentMessage } from '@mcc/shared';

import { confirmAction, showMessage } from '@/lib/platform/confirm';
import { EmptyState, ErrorState, ListGroup, Screen, SkeletonRows } from '@/ui';

import { AdminSection } from '../shared/admin-section';
import { MessageForm } from './components/message-form';
import { SentMessageRow } from './components/sent-message-row';
import { useMessageActions, useSentMessages } from './hooks';

/**
 * Messages to every student (the owner asked for it, 29 December 2026): written here, they go
 * into every student's notifications and onto Home at once, and to every phone that has the
 * newest app with notifications on. Below, what was sent, and what reached the phones.
 */
export function MessagesScreen() {
  const sent = useSentMessages();
  const actions = useMessageActions();

  const send = (values: MessageFormValues, reset: () => void) =>
    actions.send.mutate(values, {
      onSuccess: ({ push, pushError }) => {
        reset();
        if (pushError) {
          showMessage(
            'Sent, but not to the phones',
            `The message is in every student’s notifications. The phones could not be told: ${toAppError(pushError).message} Try “Send to phones” below.`,
          );
        } else if (push && !push.configured) {
          showMessage(
            'Sent to the app',
            'The message is in every student’s notifications and on Home. Phone notifications are not set up yet, so phones were not told.',
          );
        } else if (push) {
          showMessage(
            'Sent',
            pushSummary({ pushedAt: 'now', pushSent: push.sent, pushFailed: push.failed }).text,
          );
        }
      },
    });

  const pushAgain = (message: SentMessage) =>
    actions.push.mutate(message.id, {
      onSuccess: (push) =>
        showMessage(
          push.configured ? 'Sent to the phones' : 'Not set up yet',
          push.configured
            ? pushSummary({ pushedAt: 'now', pushSent: push.sent, pushFailed: push.failed }).text
            : 'Phone notifications need the app’s Firebase project. Until then messages reach students in the app only.',
        ),
      onError: (error) => showMessage('Could not tell the phones', toAppError(error).message),
    });

  const remove = async (message: SentMessage) => {
    const ok = await confirmAction({
      title: `Delete “${message.title}”?`,
      message:
        'It comes out of every student’s notifications and off Home. A notification a phone has already shown stays on that phone.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    actions.remove.mutate(message.id, {
      onError: (error) => showMessage('Could not delete the message', toAppError(error).message),
    });
  };

  return (
    <Screen edges={[]} refreshing={sent.isRefetching} onRefresh={() => void sent.refetch()}>
      <AdminSection
        title="Send a message"
        description="Every student gets it at once: in their notifications (the bell), on Home for a few days, and as a notification on their phone.">
        <MessageForm sending={actions.send.isPending} error={actions.send.error} onSend={send} />
      </AdminSection>
      <AdminSection title="Sent" padded={false}>
        {!sent.data ? (
          sent.isError ? (
            <ErrorState error={sent.error} onRetry={() => void sent.refetch()} />
          ) : (
            <SkeletonRows count={2} />
          )
        ) : sent.data.length === 0 ? (
          <EmptyState
            icon="bullhorn-outline"
            title="No messages yet"
            message="A message you send shows here, with how many phones it reached."
          />
        ) : (
          <ListGroup>
            {sent.data.map((message) => (
              <SentMessageRow
                key={message.id}
                message={message}
                pushing={actions.push.isPending && actions.push.variables === message.id}
                onPush={() => pushAgain(message)}
                onDelete={() => void remove(message)}
              />
            ))}
          </ListGroup>
        )}
      </AdminSection>
    </Screen>
  );
}
