import type { MessageFormValues } from '@mcc/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { notificationsKeys } from '@/features/notifications';

import { adminKeys } from '../shared/keys';
import { createMessage, deleteMessage, fetchSentMessages, pushMessage } from './api';

const sentKey = adminKeys.messages;

export function useSentMessages() {
  return useQuery({ queryKey: sentKey, queryFn: fetchSentMessages, staleTime: 30_000 });
}

/**
 * Sending a message: first into everyone's bell, then to the phones. The two are separate, so
 * a message whose phones could not be told is still sent, and says so; it can be sent to the
 * phones again from the list.
 */
export function useMessageActions() {
  const queryClient = useQueryClient();
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: sentKey }),
      queryClient.invalidateQueries({ queryKey: notificationsKeys.all }),
    ]);
  return {
    send: useMutation({
      mutationFn: async (values: MessageFormValues) => {
        const id = await createMessage(values);
        try {
          return { id, push: await pushMessage(id), pushError: null };
        } catch (error) {
          return { id, push: null, pushError: error };
        }
      },
      onSettled: refresh,
    }),
    push: useMutation({ mutationFn: pushMessage, onSettled: refresh }),
    remove: useMutation({ mutationFn: deleteMessage, onSettled: refresh }),
  };
}
