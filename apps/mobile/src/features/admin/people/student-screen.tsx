import {
  activeDayCount,
  formatDate,
  formatDateTime,
  formatDay,
  formatIndianMobile,
  formatWatchTime,
  groupByStudent,
  lastDays,
  percentComplete,
  secondsWatchedIn,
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
import { ActivityLegend, ActivityStrip } from './components/activity-strip';
import { DayByDay } from './components/day-by-day';
import { ACTIVITY_DAYS, useIndiaToday, useRemoveStudent, useStudent } from './hooks';
import type { CourseProgressRow } from './student-api';

/**
 * One student, as staff see them: who they are, every day of the last 30 they were seen and what
 * they did, their courses, and their tests.
 */
export function StudentScreen({ userId }: { userId: string }) {
  const { isWide } = useLayout();
  const today = useIndiaToday();
  const { student, courses, days, dayLessons, tests } = useStudent(userId, today);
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
  const month = lastDays(today, ACTIVITY_DAYS);
  const mine = groupByStudent(days.data ?? []).get(userId);
  const lastSeen = [...(mine?.keys() ?? [])].sort().at(-1);
  const figures = [
    { label: `Days seen (of ${ACTIVITY_DAYS})`, value: activeDayCount(mine, month) },
    {
      label: `Watched in ${ACTIVITY_DAYS} days`,
      value: formatWatchTime(secondsWatchedIn(mine, month)),
    },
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
              lastSeen
                ? `last seen ${lastSeen === today ? 'today' : formatDay(lastSeen)}`
                : s.last_active_at
                  ? `last active ${formatDateTime(s.last_active_at)}`
                  : 'not seen yet',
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

      <Card style={styles.month}>
        <View style={styles.monthHead}>
          <AppText variant="heading" accessibilityRole="header">
            {`The last ${ACTIVITY_DAYS} days`}
          </AppText>
          <AppText variant="caption" color="textMuted">
            One square a day, today on the right.
          </AppText>
        </View>
        {days.isPending ? (
          <SkeletonRows count={1} />
        ) : (
          <ActivityStrip days={month} activity={mine} size={isWide ? 20 : 14} wrap />
        )}
        <ActivityLegend />
        <View style={styles.figures}>
          {figures.map((figure) => (
            <Stat
              key={figure.label}
              value={figure.value}
              label={figure.label}
              size="md"
              style={isWide ? styles.figureWide : styles.figure}
            />
          ))}
        </View>
      </Card>

      <AdminSection
        title="Day by day"
        description="Each day they were seen: what they watched (and for how long), the notes they opened and the tests they took."
        bare>
        {days.isPending || dayLessons.isPending ? (
          <SkeletonRows count={3} />
        ) : days.isError ? (
          <ErrorState error={days.error} onRetry={() => void days.refetch()} />
        ) : (
          <DayByDay
            days={days.data}
            lessons={dayLessons.data ?? []}
            tests={tests.data ?? []}
            today={today}
          />
        )}
      </AdminSection>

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

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, flexWrap: 'wrap' },
  headText: { flex: 1, minWidth: 220, gap: spacing.xs },
  month: { gap: spacing.lg },
  monthHead: { gap: 2 },
  figures: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.lg },
  figure: { width: '50%', paddingRight: spacing.md },
  figureWide: { width: '16.66%', paddingRight: spacing.md },
  course: { padding: spacing.lg, gap: spacing.sm },
  remove: { alignSelf: 'flex-start' },
});
