import { zodResolver } from '@hookform/resolvers/zod';
import {
  endOfIndiaDay,
  NOTICE_AUDIENCE_NAMES,
  NOTICE_AUDIENCES,
  NOTICE_BUTTON_LABELS,
  NOTICE_KIND_NAMES,
  NOTICE_KINDS,
  NOTICE_LINK_KINDS,
  NOTICE_LINK_NAMES,
  noticeFormPreview,
  noticeFormSchema,
  type NoticeAudience,
  type NoticeFormValues,
  type NoticeKind,
  type NoticeLinkKind,
} from '@mcc/shared';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { useCourses } from '@/features/catalog';
import { NoticeCard } from '@/features/home';
import {
  AppText,
  Button,
  ChoiceKeys,
  DateTimeField,
  FormTextField,
  radius,
  spacing,
  Stage,
  SwitchRow,
  type ChoiceKey,
  type IconName,
} from '@/ui';

import { ChoiceField } from '../../shared/choice-field';
import { ErrorNotice } from '../../shared/error-notice';
import { PickFromListModal } from '../../shared/pick-from-list-modal';

const KIND_ICONS: Record<NoticeKind, IconName> = {
  info: 'bullhorn-outline',
  class: 'human-male-board',
  important: 'alert-decagram-outline',
  update: 'cellphone-arrow-down',
};
const KINDS: readonly ChoiceKey<NoticeKind>[] = NOTICE_KINDS.map((kind) => ({
  value: kind,
  label: NOTICE_KIND_NAMES[kind],
  icon: KIND_ICONS[kind],
}));
const LINKS: readonly ChoiceKey<NoticeLinkKind>[] = NOTICE_LINK_KINDS.map((kind) => ({
  value: kind,
  label: NOTICE_LINK_NAMES[kind],
}));
const AUDIENCES: readonly ChoiceKey<NoticeAudience>[] = NOTICE_AUDIENCES.map((audience) => ({
  value: audience,
  label: NOTICE_AUDIENCE_NAMES[audience],
}));

const LINK_HINTS: Record<NoticeLinkKind, string> = {
  none: 'The notice is only read.',
  store: 'Opens this app’s page on the Play Store, where a student presses Update.',
  course: 'Opens the course’s page.',
  url: 'Opens the address in the phone’s browser: a form, a result, a class link.',
};
/** A choice made with a key counts as a change, and is checked like typing is. */
const CHANGED = { shouldDirty: true, shouldValidate: true } as const;

const AUDIENCE_HINTS: Record<NoticeAudience, string> = {
  all: 'In the Android app and on the website.',
  app: 'Only in the Android app. Right for “Update the app”, which means nothing in a browser.',
  web: 'Only on the website, after sign-in.',
};

export interface NoticeFormProps {
  initialValues: NoticeFormValues;
  submitLabel: string;
  saving: boolean;
  error: unknown;
  onSubmit: (values: NoticeFormValues) => void;
  /** Edit mode: keep Save disabled until something changes. */
  disableUntilChanged?: boolean;
}

/**
 * A notice for Home: its words, its look, its one button, where it shows and when it comes
 * down. The notice is drawn at the top as students will see it, and follows every change.
 */
export function NoticeForm({
  initialValues,
  submitLabel,
  saving,
  error,
  onSubmit,
  disableUntilChanged = false,
}: NoticeFormProps) {
  const { control, handleSubmit, formState, setValue } = useForm<NoticeFormValues>({
    resolver: zodResolver(noticeFormSchema),
    defaultValues: initialValues,
  });
  const values: NoticeFormValues = { ...initialValues, ...useWatch({ control }) };
  const courses = useCourses({ includeDrafts: true });
  const [pickingCourse, setPickingCourse] = useState(false);

  const preview = noticeFormPreview(values);
  const chosenCourse = courses.data?.find((course) => course.id === values.courseId);
  return (
    <View style={styles.form}>
      <View style={styles.preview}>
        <AppText variant="label">As students see it</AppText>
        <Stage style={styles.stage}>
          <NoticeCard
            notice={{ ...preview, title: preview.title || 'Your heading' }}
            // The button is drawn, and does nothing here.
            onOpen={preview.link.kind === 'none' ? undefined : () => undefined}
          />
        </Stage>
      </View>

      <FormTextField
        control={control}
        name="title"
        label="Heading"
        placeholder="Today’s class"
        maxLength={80}
      />
      <FormTextField
        control={control}
        name="body"
        label="Message (optional)"
        placeholder="MS Excel at 4 pm in the Makhdumpur centre."
        hint="A few lines. Up to 400 letters."
        multiline
        maxLength={400}
      />
      <ChoiceKeys
        label="Look"
        options={KINDS}
        value={values.kind}
        onChange={(kind) => setValue('kind', kind, CHANGED)}
        hint={
          values.kind === 'important'
            ? 'Important is the one that is lit. Keep it for what must not be missed.'
            : 'Its picture beside the heading.'
        }
      />

      <ChoiceKeys
        label="Button"
        options={LINKS}
        value={values.linkKind}
        onChange={(linkKind) => setValue('linkKind', linkKind, CHANGED)}
        hint={LINK_HINTS[values.linkKind]}
      />
      {values.linkKind === 'course' ? (
        <Controller
          control={control}
          name="courseId"
          render={({ fieldState }) => (
            <View style={styles.tight}>
              <ChoiceField
                label="Course"
                icon="school-outline"
                chosen={
                  chosenCourse?.title ?? (values.courseId ? 'A course you cannot see' : undefined)
                }
                placeholder="No course chosen"
                chooseLabel="Choose a course"
                hint={
                  chosenCourse && !chosenCourse.isPublished
                    ? 'This course is a draft: students will see the notice without its button.'
                    : undefined
                }
                onChoose={() => setPickingCourse(true)}
                onClear={() => setValue('courseId', null, CHANGED)}
              />
              {fieldState.error ? (
                <AppText variant="caption" color="danger" accessibilityLiveRegion="polite">
                  {fieldState.error.message}
                </AppText>
              ) : null}
            </View>
          )}
        />
      ) : null}
      {values.linkKind === 'url' ? (
        <FormTextField
          control={control}
          name="linkUrl"
          label="Web address"
          placeholder="https://"
          maxLength={500}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />
      ) : null}
      {values.linkKind === 'none' ? null : (
        <FormTextField
          control={control}
          name="linkLabel"
          label="Words on the button (optional)"
          placeholder={NOTICE_BUTTON_LABELS[values.linkKind]}
          maxLength={30}
        />
      )}

      <ChoiceKeys
        label="Show"
        options={AUDIENCES}
        value={values.audience}
        onChange={(audience) => setValue('audience', audience, CHANGED)}
        hint={AUDIENCE_HINTS[values.audience]}
      />

      <SwitchRow
        label="Take it down by itself"
        description="At the time you choose, students stop seeing it. Right for today’s class."
        value={values.endsAt !== null}
        onValueChange={(on) => setValue('endsAt', on ? endOfIndiaDay(Date.now()) : null, CHANGED)}
      />
      {values.endsAt !== null ? (
        <Controller
          control={control}
          name="endsAt"
          render={({ field, fieldState }) => (
            <DateTimeField
              label="Hide after"
              value={field.value ?? ''}
              onChange={field.onChange}
              error={fieldState.error?.message}
            />
          )}
        />
      ) : null}
      <Controller
        control={control}
        name="isActive"
        render={({ field }) => (
          <SwitchRow
            label="Show on Home"
            description="Off keeps the notice here, hidden from students."
            value={field.value}
            onValueChange={field.onChange}
          />
        )}
      />

      <ErrorNotice error={error} />
      <Button
        label={submitLabel}
        loading={saving}
        disabled={disableUntilChanged && !formState.isDirty}
        onPress={handleSubmit(onSubmit)}
      />

      <PickFromListModal
        visible={pickingCourse}
        title="Open which course?"
        items={courses.data?.map((course) => ({
          id: course.id,
          title: course.title,
          ...(course.isPublished ? {} : { subtitle: 'Draft: students cannot open it' }),
        }))}
        emptyMessage="No courses yet."
        onPick={(courseId) => setValue('courseId', courseId, CHANGED)}
        onClose={() => setPickingCourse(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  preview: { gap: spacing.sm },
  stage: { borderRadius: radius.xl, padding: spacing.lg },
  tight: { gap: spacing.xs },
});
