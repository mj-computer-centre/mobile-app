import { zodResolver } from '@hookform/resolvers/zod';
import { testSeriesFormSchema, type TestSeriesFormValues } from '@mcc/shared';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';

import { Button, FormTextField, spacing } from '@/ui';

import { ErrorNotice } from '../../shared/error-notice';

/** A series' name and description, for a new series and for changing one. */
export function TestSeriesForm({
  initialValues,
  submitLabel,
  saving,
  error,
  disableUntilChanged = false,
  emphasis = 'primary',
  onSubmit,
}: {
  initialValues: TestSeriesFormValues;
  submitLabel: string;
  saving: boolean;
  error: unknown;
  disableUntilChanged?: boolean;
  emphasis?: 'primary' | 'secondary';
  onSubmit: (values: TestSeriesFormValues, done: () => void) => void;
}) {
  const { control, handleSubmit, formState, reset } = useForm<TestSeriesFormValues>({
    resolver: zodResolver(testSeriesFormSchema),
    defaultValues: initialValues,
  });

  return (
    <View style={{ gap: spacing.lg }}>
      <FormTextField
        control={control}
        name="title"
        label="Series name"
        placeholder="ADCA practice series"
      />
      <FormTextField
        control={control}
        name="description"
        label="Description (optional)"
        placeholder="Ten tests, one every Sunday, before the final exam."
        multiline
      />
      <ErrorNotice error={error} />
      <Button
        label={submitLabel}
        variant={emphasis}
        loading={saving}
        disabled={disableUntilChanged && !formState.isDirty}
        onPress={handleSubmit((values) => onSubmit(values, () => reset(values)))}
      />
    </View>
  );
}
