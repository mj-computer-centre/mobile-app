import type { Centre, TableRow } from '@mcc/shared';
import { useQuery } from '@tanstack/react-query';

import { run } from '@/lib/data';
import { supabase } from '@/lib/supabase';

export type CentreSettings = TableRow<'app_settings'>;

export const settingsKeys = {
  all: ['settings'] as const,
  // Under `all`, so saving the centre's details refreshes its branches too.
  centres: ['settings', 'centres'] as const,
};

export async function fetchSettings(): Promise<CentreSettings> {
  return run(supabase().from('app_settings').select('*').eq('id', 1).single());
}

/** The centre's contact details. Read by the Contact tab; edited in admin settings. */
export function useSettings() {
  return useQuery({ queryKey: settingsKeys.all, queryFn: fetchSettings, staleTime: 10 * 60_000 });
}

export async function fetchCentres(): Promise<Centre[]> {
  return run(
    supabase()
      .from('centres')
      .select('id, name, address, map_url, position')
      .order('position')
      .order('created_at'),
  );
}

/** The centre's branches, main branch first. Public, like the contact details. */
export function useCentres() {
  return useQuery({
    queryKey: settingsKeys.centres,
    queryFn: fetchCentres,
    staleTime: 10 * 60_000,
  });
}
