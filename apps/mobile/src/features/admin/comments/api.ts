import {
  toAdminCommentThread,
  type AdminCommentCounts,
  type AdminCommentFilter,
  type AdminCommentThread,
  type AdminCommentThreadRow,
} from '@mcc/shared';

import { run } from '@/lib/data';
import { supabase } from '@/lib/supabase';

/** Threads across every video and test, the most recently active first. Staff only. */
export async function fetchAdminCommentThreads(
  filter: AdminCommentFilter,
): Promise<AdminCommentThread[]> {
  const rows = (await run(
    supabase().rpc('admin_comment_threads', { p_filter: filter, p_limit: 100 }),
  )) as unknown as AdminCommentThreadRow[];
  return rows.map(toAdminCommentThread);
}

/** How many threads wait for a reply, and how many hold a report to look at. */
export async function fetchAdminCommentCounts(): Promise<AdminCommentCounts> {
  const rows = await run(supabase().rpc('admin_comment_counts'));
  return { unanswered: rows[0]?.unanswered ?? 0, reported: rows[0]?.reported ?? 0 };
}
