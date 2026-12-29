import { zodResolver } from '@hookform/resolvers/zod';
import {
  LEVEL_NAMES,
  sectionFormSchema,
  type GroupLevel,
  type SectionFormValues,
} from '@mcc/shared';
import { Controller, useForm } from 'react-hook-form';
import { View } from 'react-native';

import { Button, FormTextField, spacing } from '@/ui';

import { ColorField } from '../../shared/color-field';
import { ErrorNotice } from '../../shared/error-notice';
import { useUpdateSection } from '../hooks';

export function SectionDetailsForm({
  sectionId,
  level,
  initialValues,
}: {
  sectionId: string;
  level: GroupLevel;
  initialValues: SectionFormValues;
}) {
  const update = useUpdateSection(sectionId);
  const { control, handleSubmit, formState, reset } = useForm<SectionFormValues>({
    resolver: zodResolver(sectionFormSchema),
    defaultValues: initialValues,
  });

  return (
    <View style={{ gap: spacing.lg }}>
      <FormTextField
        control={control}
        name="title"
        label={`${LEVEL_NAMES[level]} name`}
        placeholder="MS Word"
      />
      <FormTextField
        control={control}
        name="description"
        label="Description (optional)"
        multiline
      />
      <Controller
        control={control}
        name="color"
        render={({ field }) => (
          <ColorField
            value={field.value}
            onChange={field.onChange}
            hint={`The colour of this ${LEVEL_NAMES[level].toLowerCase()} wherever students see it listed.`}
          />
        )}
      />
      <Controller
        control={control}
        name="textColor"
        render={({ field }) => (
          <ColorField
            kind="text"
            value={field.value}
            onChange={field.onChange}
            hint={`The colour of its name, wherever students see this ${LEVEL_NAMES[level].toLowerCase()}. Every colour here can be read on any background.`}
          />
        )}
      />
      <ErrorNotice error={update.error} />
      <Button
        label="Save changes"
        loading={update.isPending}
        disabled={!formState.isDirty}
        onPress={handleSubmit((values) =>
          update.mutate(values, { onSuccess: () => reset(values) }),
        )}
      />
    </View>
  );
}
