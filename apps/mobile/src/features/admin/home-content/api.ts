import {
  centreFormToRow,
  noticeFormToRow,
  settingsFormToRow,
  type CentreFormValues,
  type NoticeFormValues,
  type SettingsFormValues,
} from '@mcc/shared';

import { run, runVoid } from '@/lib/data';
import { supabase } from '@/lib/supabase';

// Home notices. Row-level security lets only staff change them; the list itself is read with
// the Home screen's own query (features/home), which gives staff every notice.

/** Writes a new notice. The database puts it first. Returns its id. */
export async function createNotice(values: NoticeFormValues): Promise<string> {
  const row = await run(
    supabase().from('home_notices').insert(noticeFormToRow(values)).select('id').single(),
  );
  return row.id;
}

export async function updateNotice(noticeId: string, values: NoticeFormValues): Promise<void> {
  await runVoid(supabase().from('home_notices').update(noticeFormToRow(values)).eq('id', noticeId));
}

/** Shows a notice on Home, or takes it off, without opening it. */
export async function setNoticeActive(noticeId: string, isActive: boolean): Promise<void> {
  await runVoid(supabase().from('home_notices').update({ is_active: isActive }).eq('id', noticeId));
}

export async function deleteNotice(noticeId: string): Promise<void> {
  await runVoid(supabase().from('home_notices').delete().eq('id', noticeId));
}

/** Every notice's id, in the new order (the first is the first on Home). */
export async function saveNoticeOrder(noticeIds: string[]): Promise<void> {
  await runVoid(supabase().rpc('reorder_home_notices', { p_ids: noticeIds }));
}

export async function saveSettings(values: SettingsFormValues): Promise<void> {
  await runVoid(supabase().from('app_settings').update(settingsFormToRow(values)).eq('id', 1));
}

// The centre's branches. Row-level security lets only staff change them.

export async function addCentre(values: CentreFormValues, position: number): Promise<void> {
  await runVoid(
    supabase()
      .from('centres')
      .insert({ ...centreFormToRow(values), position }),
  );
}

export async function updateCentre(centreId: string, values: CentreFormValues): Promise<void> {
  await runVoid(supabase().from('centres').update(centreFormToRow(values)).eq('id', centreId));
}

export async function deleteCentre(centreId: string): Promise<void> {
  await runVoid(supabase().from('centres').delete().eq('id', centreId));
}

/** Every branch's id, in the new order (the first is the main branch). */
export async function saveCentreOrder(centreIds: string[]): Promise<void> {
  await runVoid(supabase().rpc('reorder_centres', { p_ids: centreIds }));
}
