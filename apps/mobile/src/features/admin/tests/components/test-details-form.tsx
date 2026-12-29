import { zodResolver } from '@hookform/resolvers/zod';
import {
  LEAVE_RULE_CHOICES,
  questionSecondsFor,
  questionTimerChoices,
  questionTimerHint,
  testFormSchema,
  toAppError,
  WHAT_LEAVING_IS,
  type QuestionTimerChoice,
  type TestFormValues,
} from '@mcc/shared';
import { useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';

import { useCourses } from '@/features/catalog';
import {
  AppText,
  Button,
  ChoiceKeys,
  DateTimeField,
  FormTextField,
  SegmentedControl,
  spacing,
  SwitchRow,
} from '@/ui';

import { ChoiceField } from '../../shared/choice-field';
import { PickFromListModal } from '../../shared/pick-from-list-modal';

export interface TestDetailsFormProps {
  initialValues: TestFormValues;
  submitLabel: string;
  onSubmit: (values: TestFormValues) => void;
  saving: boolean;
  error: unknown;
  /** Edit mode: keep Save disabled until something changes. */
  disableUntilChanged?: boolean;
  /** Fields that are not part of the test's row, shown after the course (the series, on New test). */
  extraFields?: ReactNode;
  /** How many questions the test has, once it has some: the form says how long a timed test lasts. */
  questionCount?: number | undefined;
}

/** What a test is and when it runs. Its questions are edited separately, once it exists. */
export function TestDetailsForm({
  initialValues,
  submitLabel,
  onSubmit,
  saving,
  error,
  disableUntilChanged = false,
  extraFields,
  questionCount,
}: TestDetailsFormProps) {
  const courses = useCourses({ includeDrafts: true });
  const [pickingCourse, setPickingCourse] = useState(false);
  const { control, handleSubmit, formState, setValue } = useForm<TestFormValues>({
    resolver: zodResolver(testFormSchema),
    defaultValues: initialValues,
  });
  const courseId = useWatch({ control, name: 'courseId' });
  const questionTimer = useWatch({ control, name: 'questionTimer' });
  // A test timed question by question lasts as long as its questions: it has no minutes to set.
  const timedByQuestion = questionSecondsFor(questionTimer) !== null;
  const course = courses.data?.find((item) => item.id === courseId);
  const setCourse = (id: string) =>
    setValue('courseId', id, { shouldDirty: true, shouldTouch: true });

  return (
    <View style={styles.form}>
      <FormTextField
        control={control}
        name="title"
        label="Test name"
        placeholder="MS Word unit test"
      />
      <FormTextField
        control={control}
        name="description"
        label="Instructions (optional)"
        hint="Students read this before they start."
        placeholder="Read each question carefully. There is one right answer to each."
        multiline
      />

      <ChoiceField
        label="Course (optional)"
        icon="book-open-page-variant-outline"
        chosen={courseId ? (course?.title ?? 'A course') : undefined}
        placeholder="Not linked to a course"
        chooseLabel="Choose a course"
        hint="A test linked to a course also appears on that course’s page."
        onChoose={() => setPickingCourse(true)}
        onClear={() => setCourse('')}
      />
      {extraFields}

      <View style={styles.pair}>
        <View style={styles.half}>
          <Controller
            control={control}
            name="startsAt"
            render={({ field, fieldState }) => (
              <DateTimeField
                label="Opens"
                value={field.value}
                onChange={field.onChange}
                error={fieldState.error?.message}
              />
            )}
          />
        </View>
        <View style={styles.half}>
          <Controller
            control={control}
            name="endsAt"
            render={({ field, fieldState }) => (
              <DateTimeField
                label="Closes"
                value={field.value}
                onChange={field.onChange}
                error={fieldState.error?.message}
              />
            )}
          />
        </View>
      </View>
      <AppText variant="caption" color="textMuted">
        {timedByQuestion
          ? 'Students can start any time between these two. Each student gets the time of all the questions, or until the closing time if that comes first.'
          : 'Students can start any time between these two. Each student gets the minutes below, or until the closing time if that comes first.'}
      </AppText>

      <Controller
        control={control}
        name="questionTimer"
        render={({ field }) => (
          <ChoiceKeys<QuestionTimerChoice>
            label="Time for each question"
            options={questionTimerChoices(field.value as QuestionTimerChoice)}
            value={field.value as QuestionTimerChoice}
            onChange={field.onChange}
            hint={questionTimerHint(questionSecondsFor(field.value), questionCount ?? null)}
          />
        )}
      />

      <View style={styles.pair}>
        {timedByQuestion ? null : (
          <View style={styles.half}>
            <FormTextField
              control={control}
              name="durationMinutes"
              label="Minutes students get"
              keyboardType="number-pad"
              placeholder="30"
            />
          </View>
        )}
        <View style={styles.half}>
          <FormTextField
            control={control}
            name="passPercent"
            label="Pass mark % (optional)"
            hint="Leave empty if the test has no pass mark."
            keyboardType="number-pad"
            placeholder="40"
          />
        </View>
      </View>

      <Controller
        control={control}
        name="allowLate"
        render={({ field }) => (
          <SwitchRow
            label="Let students who missed it take it later"
            description="Their test is marked as taken late. You can switch this on after the test has ended."
            value={field.value}
            onValueChange={field.onChange}
          />
        )}
      />
      <Controller
        control={control}
        name="allowRetake"
        render={({ field }) => (
          <SwitchRow
            label="Let students retake it"
            description="While the test is open, a student can take it again as many times as they like. Their best score counts. Off: one attempt each. You can change this later."
            value={field.value}
            onValueChange={field.onChange}
          />
        )}
      />
      <Controller
        control={control}
        name="leaveRule"
        render={({ field }) => (
          <View style={styles.choice}>
            <AppText variant="bodyStrong">If a student leaves the test</AppText>
            <SegmentedControl
              segments={LEAVE_RULE_CHOICES}
              value={field.value}
              onChange={field.onChange}
              accessibilityLabel="If a student leaves the test"
            />
            <AppText variant="caption" color="textMuted">
              {LEAVE_RULE_CHOICES.find((choice) => choice.value === field.value)?.description}
            </AppText>
            {field.value === 'off' ? null : (
              <AppText variant="caption" color="textMuted">
                {`Leaving means ${WHAT_LEAVING_IS}. The screen stays on during the test, so a phone does not lock by itself. A student still on an older version of the app is not watched, and the results say so. A change here applies to tests started after it.`}
              </AppText>
            )}
          </View>
        )}
      />
      <Controller
        control={control}
        name="showReview"
        render={({ field }) => (
          <SwitchRow
            label="Show students the correct answers after the test closes"
            description="Off keeps the answers hidden. Students still see their score."
            value={field.value}
            onValueChange={field.onChange}
          />
        )}
      />
      <Controller
        control={control}
        name="isPublished"
        render={({ field }) => (
          <SwitchRow
            label="Show to students"
            description="Off keeps it as a draft that only staff can see."
            value={field.value}
            onValueChange={field.onChange}
          />
        )}
      />

      {error ? (
        <AppText color="danger" accessibilityLiveRegion="polite">
          {toAppError(error).message}
        </AppText>
      ) : null}
      <Button
        label={submitLabel}
        loading={saving}
        disabled={disableUntilChanged && !formState.isDirty}
        onPress={handleSubmit(onSubmit)}
      />

      <PickFromListModal
        visible={pickingCourse}
        title="Which course is this test for?"
        items={courses.data?.map((item) => ({
          id: item.id,
          title: item.title,
          ...(item.isPublished ? {} : { subtitle: 'Draft' }),
        }))}
        emptyMessage="No courses yet."
        onPick={setCourse}
        onClose={() => setPickingCourse(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  // Two fields side by side where there is room; one under the other on a phone.
  pair: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  half: { flexGrow: 1, flexBasis: 240, minWidth: 0 },
  // A label, the choices and what the chosen one does: one field, like a switch row.
  choice: { gap: spacing.sm },
});
