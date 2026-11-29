import { z } from 'zod';

import type { TableInsert, TableRow } from '../db';

/** One of the centre's branches, as the Contact page shows it. */
export type Centre = Pick<TableRow<'centres'>, 'id' | 'name' | 'address' | 'map_url' | 'position'>;

export const centreFormSchema = z.object({
  name: z.string().trim().min(1, 'Enter the branch’s name').max(120),
  address: z.string().trim().min(1, 'Enter the address').max(500),
  mapUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (value) => value === '' || /^https:\/\/\S+$/.test(value),
      'Paste a full link starting with https://',
    ),
});

export type CentreFormValues = z.infer<typeof centreFormSchema>;

export function centreFormToRow(
  values: CentreFormValues,
): Pick<TableInsert<'centres'>, 'name' | 'address' | 'map_url'> {
  return {
    name: values.name.trim(),
    address: values.address.trim(),
    map_url: values.mapUrl.trim() || null,
  };
}

export function centreRowToForm(
  centre: Pick<Centre, 'name' | 'address' | 'map_url'>,
): CentreFormValues {
  return { name: centre.name, address: centre.address, mapUrl: centre.map_url ?? '' };
}

/**
 * Where a branch's Directions button goes: the Maps link the centre saved, or else a Maps search
 * for its address, so every branch can be found even before anyone pastes a link.
 */
export function centreDirectionsUrl(centre: Pick<Centre, 'address' | 'map_url'>): string {
  if (centre.map_url) return centre.map_url;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(centre.address)}`;
}

/** "Makhdumpur, Paibigha and Kespa (Allipur)": the branches by place, for one line of text. */
export function centrePlaces(centres: readonly Pick<Centre, 'name'>[]): string {
  const places = centres.map((centre) => centre.name.replace(/\s+centre$/i, '').trim());
  if (places.length <= 1) return places[0] ?? '';
  return `${places.slice(0, -1).join(', ')} and ${places[places.length - 1]}`;
}
