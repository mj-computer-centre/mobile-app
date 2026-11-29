import { zodResolver } from '@hookform/resolvers/zod';
import { centreFormSchema, centreRowToForm, type Centre, type CentreFormValues } from '@mcc/shared';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { Button, FormTextField, Sheet, spacing } from '@/ui';

import { ErrorNotice } from '../shared/error-notice';
import { useCentreActions } from './hooks';

const EMPTY: CentreFormValues = { name: '', address: '', mapUrl: '' };

export interface CentreSheetProps {
  /** The branch being changed, 'new' to add one, or null while the sheet is closed. */
  target: Centre | 'new' | null;
  /** Where a new branch goes: after the others. */
  nextPosition: number;
  onClose: () => void;
}

/** Add or change one branch: its name, its address and, if the centre has one, its Maps link. */
export function CentreSheet({ target, nextPosition, onClose }: CentreSheetProps) {
  if (!target) return null;
  // Keyed so the fields start from this branch each time the sheet opens.
  return (
    <CentreForm
      key={target === 'new' ? 'new' : target.id}
      target={target}
      nextPosition={nextPosition}
      onClose={onClose}
    />
  );
}

function CentreForm({
  target,
  nextPosition,
  onClose,
}: {
  target: Centre | 'new';
  nextPosition: number;
  onClose: () => void;
}) {
  const actions = useCentreActions();
  const isNew = target === 'new';
  const save = isNew ? actions.add : actions.update;
  const { control, handleSubmit } = useForm<CentreFormValues>({
    resolver: zodResolver(centreFormSchema),
    defaultValues: isNew ? EMPTY : centreRowToForm(target),
  });

  const submit = handleSubmit((values) => {
    if (isNew) actions.add.mutate({ values, position: nextPosition }, { onSuccess: onClose });
    else actions.update.mutate({ id: target.id, values }, { onSuccess: onClose });
  });

  return (
    <Sheet
      visible
      onClose={onClose}
      title={isNew ? 'Add a centre' : `Change ${target.name}`}
      description="Shown on the Contact page of the app and the website."
      closeLabel="Cancel">
      <View style={styles.fields}>
        <FormTextField control={control} name="name" label="Name" placeholder="Paibigha Centre" />
        <FormTextField control={control} name="address" label="Address" multiline />
        <FormTextField
          control={control}
          name="mapUrl"
          label="Google Maps link (optional)"
          hint="In Google Maps, open the centre, tap Share and copy the link. Without one, Directions searches Maps for the address."
          autoCapitalize="none"
          keyboardType="url"
        />
        <ErrorNotice error={save.error} />
        <Button
          label={isNew ? 'Add centre' : 'Save'}
          loading={save.isPending}
          onPress={() => void submit()}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  fields: { gap: spacing.lg },
});
