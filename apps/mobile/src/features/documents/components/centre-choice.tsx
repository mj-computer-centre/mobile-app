import { shortCentreName, type Centre } from '@mcc/shared';

import { setMyCentre } from '@/lib/my-centre';
import { ChoiceKeys } from '@/ui';

/**
 * "Which centre is yours?": a key for each branch. Kept on this device only; it decides which
 * branch's documents are listed, and can be changed at any time.
 */
export function CentreChoice({
  centres,
  chosen,
  label = 'Your centre',
}: {
  centres: readonly Centre[];
  chosen: string | null;
  label?: string;
}) {
  if (centres.length < 2) return null;
  return (
    <ChoiceKeys
      label={label}
      options={centres.map((centre) => ({
        value: centre.id,
        label: shortCentreName(centre.name),
      }))}
      value={chosen ?? ''}
      onChange={setMyCentre}
    />
  );
}
