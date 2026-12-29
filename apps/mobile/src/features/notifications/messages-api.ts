import { toCentreMessage, type CentreMessage, type CentreMessageRow } from '@mcc/shared';

import { run, runVoid } from '@/lib/data';
import { supabase } from '@/lib/supabase';

/** The centre's messages, newest first, with whether the caller has read each. */
export async function fetchCentreMessages(): Promise<CentreMessage[]> {
  const rows = (await run(
    supabase().rpc('my_centre_messages', { p_limit: 50 }),
  )) as unknown as CentreMessageRow[];
  return rows.map(toCentreMessage);
}

/** How many of them the caller has not read: they count on the bell. */
export async function fetchUnreadMessageCount(): Promise<number> {
  return run(supabase().rpc('my_unread_centre_message_count'));
}

export async function markMessageRead(messageId: string): Promise<void> {
  await runVoid(supabase().rpc('mark_centre_message_read', { p_message_id: messageId }));
}

export async function markAllMessagesRead(): Promise<void> {
  await runVoid(supabase().rpc('mark_all_centre_messages_read'));
}
