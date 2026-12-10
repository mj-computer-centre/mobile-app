import { zodResolver } from '@hookform/resolvers/zod';
import {
  documentFormSchema,
  DRIVE_KIND_NAMES,
  parseDriveLink,
  shortCentreName,
  type Centre,
  type DocumentFormValues,
} from '@mcc/shared';
import { useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { Button, ChoiceKeys, FormTextField, Notice, spacing, SwitchRow } from '@/ui';

import { ErrorNotice } from '../../shared/error-notice';

// One string: a notice holds a single run of words.
const DRIVE_STEPS =
  '1. Share → General access → “Anyone with the link”, as Viewer. Without this, students see a sign-in page instead of the document.\n\n' +
  '2. Share → the gear at the top → switch off “Viewers and commenters can see the option to download, print and copy”. This is what stops downloading: the app cannot set it for you.';

/** The key for "every branch": a form value cannot be null in a row of keys. */
const EVERY = 'every';
/** A choice made with a key counts as a change, and is checked like typing is. */
const CHANGED = { shouldDirty: true, shouldValidate: true } as const;

export interface DocumentFormProps {
  initialValues: DocumentFormValues;
  centres: readonly Centre[];
  submitLabel: string;
  saving: boolean;
  error: unknown;
  onSubmit: (values: DocumentFormValues) => void;
  /** Edit mode: keep Save disabled until something changes. */
  disableUntilChanged?: boolean;
}

/**
 * A document: its name, the Google Drive link, and the branch it is for. The link is read as it
 * is typed, and the form says what it found, so a wrong link is seen before saving.
 */
export function DocumentForm({
  initialValues,
  centres,
  submitLabel,
  saving,
  error,
  onSubmit,
  disableUntilChanged = false,
}: DocumentFormProps) {
  const { control, handleSubmit, formState, setValue } = useForm<DocumentFormValues>({
    resolver: zodResolver(documentFormSchema),
    defaultValues: initialValues,
    mode: 'onChange',
  });
  const values: DocumentFormValues = { ...initialValues, ...useWatch({ control }) };
  const found = parseDriveLink(values.link);

  return (
    <View style={styles.form}>
      <FormTextField
        control={control}
        name="title"
        label="Name"
        placeholder="Time table: December"
        maxLength={120}
      />
      <FormTextField
        control={control}
        name="link"
        label="Google Drive link"
        placeholder="https://drive.google.com/file/d/…"
        hint={
          found
            ? `Found: ${DRIVE_KIND_NAMES[found.kind]}.`
            : 'In Drive: open the file, press Share, then “Copy link”. Paste it here.'
        }
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        maxLength={500}
      />
      <ChoiceKeys
        label="For"
        options={[
          { value: EVERY, label: 'Every centre' },
          ...centres.map((centre) => ({ value: centre.id, label: shortCentreName(centre.name) })),
        ]}
        value={values.centreId ?? EVERY}
        onChange={(value) => setValue('centreId', value === EVERY ? null : value, CHANGED)}
        hint={
          values.centreId
            ? 'Listed for students who chose this centre.'
            : 'Listed for every student.'
        }
      />
      <SwitchRow
        label="Show to students"
        description="Off keeps it here, ready, without students seeing it."
        value={values.isActive}
        onValueChange={(isActive) => setValue('isActive', isActive, CHANGED)}
      />
      <Notice tone="warning" title="Two settings in Google Drive, before you paste">
        {DRIVE_STEPS}
      </Notice>
      <ErrorNotice error={error} />
      <Button
        label={submitLabel}
        icon="check"
        loading={saving}
        disabled={disableUntilChanged && !formState.isDirty}
        onPress={() => void handleSubmit(onSubmit)()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
});
