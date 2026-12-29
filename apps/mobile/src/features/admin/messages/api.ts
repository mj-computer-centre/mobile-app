import {
  pushMessageResponseSchema,
  toSentMessage,
  type MessageFormValues,
  type PushMessageResponse,
  type SentMessage,
} from '@mcc/shared';

import { invokeFunction, run, runVoid } from '@/lib/data';
import { supabase } from '@/lib/supabase';

const FIELDS = 'id, title, body, created_at, pushed_at, push_sent, push_failed';

/** The messages sent so far, newest first, with what reached the phones. */
export async function fetchSentMessages(): Promise<SentMessage[]> {
  const rows = await run(
    supabase()
      .from('centre_messages')
      .select(FIELDS)
      .order('created_at', { ascending: false })
      .limit(50),
  );
  return rows.map(toSentMessage);
}

/** Puts the message in everyone's bell. Returns its id, for sending it to the phones. */
export async function createMessage(values: MessageFormValues): Promise<string> {
  const row = await run(
    supabase()
      .from('centre_messages')
      .insert({ title: values.title.trim(), body: values.body.trim() })
      .select('id')
      .single(),
  );
  return row.id;
}

/** Tells every phone (push-message). A message is sent to the phones once. */
export async function pushMessage(messageId: string): Promise<PushMessageResponse> {
  return invokeFunction('push-message', { messageId }, pushMessageResponseSchema);
}

/** Takes the message out of everyone's bell and Home. A notification already on a phone stays. */
export async function deleteMessage(messageId: string): Promise<void> {
  await runVoid(supabase().from('centre_messages').delete().eq('id', messageId));
}
