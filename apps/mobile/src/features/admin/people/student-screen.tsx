import {
  formatDate,
  formatDateTime,
  formatDuration,
  formatIndianMobile,
  percentComplete,
  toAppError,
  watchedShare,
} from '@mcc/shared';
import { router, Stack } from 'expo-router';
import { Linking, StyleSheet, View } from 'react-native';

import { confirmAction, showMessage } from '@/lib/platform/confirm';
import { routes } from '@/lib/routes';
import {
  AppText,
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorState,
  IconChip,
  ListGroup,
  ListRow,
  LoadingState,
  ProgressBar,
  Screen,
  SkeletonRows,
  spacing,
  Stat,
  useLayout,
} from '@/ui';

import { AdminSection } from '../shared/admin-section';
import { useRemoveStudent, useStudent } from './hooks';
import type { ActivityRow, CourseProgressRow } from './student-api';

/** One student, as staff see them: who they are, and what they have watched, read and taken. */
export function StudentScreen({ userId }: { userId: string }) {
  const { isWide } = useLayout();
  const { student, courses, activity, tests } = useStudent(userId);
  const remove = useRemoveStudent();

  if (student.isPending) return <LoadingState />;
  if (student.isError)
    return <ErrorState error={student.error} onRetry={() => void student.refetch()} />;
  const s = student.data;
  if (!s) {
    return (
      <EmptyState
        icon="account-off-outline"
        title="This student is not here"
        message="They may have deleted their account."
      />
    );
  }

  const name = s.full_name || s.email || 'Unnamed';
  const figures = [
    { label: 'Videos watched', value: s.videos_watched ?? 0 },
    { label: 'Videos started', value: s.videos_started ?? 0 },
    { label: 'PDFs opened', value: s.pdfs_opened ?? 0 },
    { label: 'Tests taken', value: s.tests_taken ?? 0 },
  ];
  const confirmRemove = async () => {
    const ok = await confirmAction({
      title: `Delete ${name}’s account?`,
      message:
        'Their profile, mobile number, video progress and test results are removed for good. They can sign in again later, but as a new student. This cannot be undone.',
      confirmLabel: 'Delete account',
      destructive: true,
    });
    if (!ok) return;
    remove.mutate(userId, {
      onSuccess: () => {
        if (router.canGoBack()) router.back();
        else router.replace(routes.admin.students);
      },
      onError: (error) => showMessage('Could not delete the account', toAppError(error).message),
    });
  };
  const started = (courses.data ?? []).filter((c) => c.lastOpenedAt || c.videosWatched > 0);
  const notStarted = (courses.data ?? []).filter((c) => !c.lastOpenedAt && c.videosWatched === 0);

  return (
    <Screen edges={[]} width="wide">
      <Stack.Screen options={{ title: name }} />
      <View style={styles.head}>
        <Avatar name={name} size={56} />
        <View style={styles.headText}>
          <AppText variant="title" accessibilityRole="header">
            {name}
          </AppText>
          <AppText color="textMuted" selectable>
            {[s.phone ? formatIndianMobile(s.phone) : null, s.email, s.city]
              .filter(Boolean)
              .join(' · ')}
          </AppText>
          <AppText variant="caption" color="textMuted">
            {[
              s.created_at ? `Joined ${formatDate(s.created_at)}` : null,
              s.last_active_at
                ? `last active ${formatDateTime(s.last_active_at)}`
                : 'has not opened a lesson yet',
              s.interested_course_title ? `interested in ${s.interested_course_title}` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </AppText>
        </View>
        {s.phone ? (
          <Button
            label="Call"
            icon="phone"
            variant="secondary"
            compact
            onPress={() => void Linking.openURL(`tel:+91${s.phone}`)}
          />
        ) : null}
      </View>

      <Card style={styles.figures}>
        {figures.map((figure) => (
          <Stat
            key={figure.label}
            value={figure.value}
            label={figure.label}
            style={isWide ? styles.figureWide : styles.figure}
          />
        ))}
      </Card>

      <AdminSection
        title="Courses"
        description="Each course’s videos watched (to nine tenths or more) and PDFs opened."
        bare>
        {courses.isPending ? (
          <SkeletonRows count={2} />
        ) : courses.isError ? (
          <ErrorState error={courses.error} onRetry={() => void courses.refetch()} />
        ) : started.length === 0 ? (
          <AppText color="textMuted">Not started any course yet.</AppText>
        ) : (
          <ListGroup>
            {started.map((course) => (
              <CourseProgress key={course.courseId} course={course} />
            ))}
          </ListGroup>
        )}
        {notStarted.length > 0 && started.length > 0 ? (
          <AppText variant="caption" color="textMuted">
            {`Not started: ${notStarted.map((c) => c.title).join(', ')}`}
          </AppText>
        ) : null}
      </AdminSection>

      <AdminSection title="Recently studied" description="The last videos and notes opened." bare>
        {activity.isPending ? (
          <SkeletonRows count={3} />
        ) : activity.isError ? (
          <ErrorState error={activity.error} onRetry={() => void activity.refetch()} />
        ) : activity.data.length === 0 ? (
          <AppText color="textMuted">Nothing opened yet.</AppText>
        ) : (
          <ListGroup>
            {activity.data.map((item) => (
              <ListRow
                key={item.lessonId}
                title={item.title}
                subtitle={describeActivity(item)}
                leading={
                  <IconChip
                    name={item.kind === 'video' ? 'play-circle-outline' : 'file-document-outline'}
                    tone={item.done ? 'success' : 'neutral'}
                    size={40}
                  />
                }
              />
            ))}
          </ListGroup>
        )}
      </AdminSection>

      <AdminSection title="Tests" bare>
        {tests.isPending ? (
          <SkeletonRows count={2} />
        ) : tests.isError ? (
          <ErrorState error={tests.error} onRetry={() => void tests.refetch()} />
        ) : tests.data.length === 0 ? (
          <AppText color="textMuted">No tests taken yet.</AppText>
        ) : (
          <ListGroup>
            {tests.data.map((test) => (
              <ListRow
                key={test.attemptId}
                title={test.title}
                subtitle={[
                  test.isFinished
                    ? `${test.score} of ${test.totalMarks} marks`
                    : 'Taking it now, or left before the end',
                  test.isLate ? 'taken late' : null,
                  formatDateTime(test.startedAt),
                ]
                  .filter(Boolean)
                  .join(' · ')}
                leading={<IconChip name="clipboard-text-outline" size={40} tone="neutral" />}
                onPress={() => router.push(routes.admin.testAttempt(test.testId, test.attemptId))}
                navigates
              />
            ))}
          </ListGroup>
        )}
      </AdminSection>

      <AdminSection
        title="Account"
        description="Deleting removes the student and everything kept for them. Use it for fake or duplicate accounts, or when a student asks."
        bare>
        <Button
          label="Delete this student’s account"
          icon="delete-outline"
          variant="danger"
          loading={remove.isPending}
          onPress={() => void confirmRemove()}
          style={styles.remove}
        />
      </AdminSection>
    </Screen>
  );
}

function CourseProgress({ course }: { course: CourseProgressRow }) {
  const share = watchedShare(course);
  return (
    <View style={styles.course}>
      <AppText variant="bodyStrong">{course.title}</AppText>
      {course.videos > 0 ? <ProgressBar value={share} height={6} /> : null}
      <AppText variant="caption" color="textMuted">
        {[
          `${percentComplete(share)}% complete`,
          `${course.videosWatched} of ${course.videos} videos watched`,
          course.pdfs > 0 ? `${course.pdfsOpened} of ${course.pdfs} PDFs opened` : null,
          course.lastOpenedAt ? `last opened ${formatDateTime(course.lastOpenedAt)}` : null,
        ]
          .filter(Boolean)
          .join(' · ')}
      </AppText>
    </View>
  );
}

/** "Video · watched · ADCA · 30 Nov, 4:12 pm" or "Video · stopped at 3:20 of 7:24 · …". */
function describeActivity(item: ActivityRow): string {
  const state =
    item.kind === 'pdf'
      ? 'PDF opened'
      : item.done
        ? 'Video watched'
        : `Video, stopped at ${formatDuration(item.positionSeconds)}${
            item.durationSeconds ? ` of ${formatDuration(item.durationSeconds)}` : ''
          }`;
  return [state, item.courseTitle, formatDateTime(item.lastOpenedAt)].filter(Boolean).join(' · ');
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, flexWrap: 'wrap' },
  headText: { flex: 1, minWidth: 220, gap: spacing.xs },
  figures: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.lg },
  figure: { width: '50%', paddingRight: spacing.md },
  figureWide: { flex: 1, paddingRight: spacing.md },
  course: { padding: spacing.lg, gap: spacing.sm },
  remove: { alignSelf: 'flex-start' },
});
