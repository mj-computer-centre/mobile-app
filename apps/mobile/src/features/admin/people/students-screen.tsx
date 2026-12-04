import {
  activeDayCount,
  activityLevel,
  closedTestProgress,
  dailyCounts,
  dailyDays,
  daysBetween,
  formatDay,
  groupByStudent,
  indiaDay,
  lastDays,
  secondsWatchedIn,
  seenEveryDay,
  toAppError,
  type DailyActivity,
} from '@mcc/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { showMessage } from '@/lib/platform/confirm';
import { routes } from '@/lib/routes';
import {
  AppText,
  Button,
  Divider,
  EmptyState,
  ErrorState,
  MAX_WIDE_CONTENT_WIDTH,
  radius,
  Screen,
  SearchField,
  SegmentedControl,
  SkeletonRows,
  spacing,
  useLayout,
  useTheme,
} from '@/ui';

import type { Student } from './api';
import { StudentRow } from './components/student-row';
import { StudentsOverview } from './components/students-overview';
import { useDailyActivity, useExportStudents, useIndiaToday, useStudents } from './hooks';

// "daily": seen on every day since the first of December, for following Google Play's testers.
type Show = 'all' | 'today' | 'week' | 'daily' | 'away';
type Order = 'active' | 'joined' | 'watched';

/** A student not seen for this many days or more is "away". */
const AWAY_DAYS = 3;

/** What the "Daily" list is, and how today stands for the students on it. */
function dailyLine(since: string, listed: number, seenToday: number): string {
  const waiting = listed - seenToday;
  const today =
    listed === 0
      ? ''
      : waiting === 0
        ? ' All of them have been seen today.'
        : ` ${seenToday} have been seen today; ${waiting} not yet, and ${waiting === 1 ? 'leaves' : 'leave'} this list tomorrow unless seen by midnight.`;
  return `Seen every day since ${formatDay(since)}, on the app or the website. Each row shows the Google account the student signs in with.${today}`;
}

export function StudentsScreen() {
  const { colors } = useTheme();
  const { isWide } = useLayout();
  const today = useIndiaToday();
  const students = useStudents();
  const activity = useDailyActivity(today);
  const exportCsv = useExportStudents();
  const [search, setSearch] = useState('');
  const [show, setShow] = useState<Show>('all');
  const [order, setOrder] = useState<Order>('active');

  if (students.isPending) {
    return (
      <Screen edges={[]}>
        <SkeletonRows count={6} />
      </Screen>
    );
  }
  if (students.isError)
    return <ErrorState error={students.error} onRetry={() => void students.refetch()} />;

  const fortnight = lastDays(today, 14);
  const week = lastDays(today, 7);
  const since = dailyDays(today);
  const rows: DailyActivity[] = activity.data ?? [];
  const byStudent = groupByStudent(rows);
  const daysOf = (s: Student) => (s.id ? byStudent.get(s.id) : undefined);
  // The last day a student was seen: from the daily report, else their last lesson or test.
  const lastSeen = (s: Student): string | null => {
    const seen = [...(daysOf(s)?.keys() ?? [])].sort().at(-1);
    return seen ?? (s.last_active_at ? indiaDay(s.last_active_at) : null);
  };
  const isShown: Record<Show, (s: Student) => boolean> = {
    all: () => true,
    today: (s) => activityLevel(daysOf(s)?.get(today)) !== 'none',
    week: (s) => activeDayCount(daysOf(s), week) > 0,
    daily: (s) => seenEveryDay(daysOf(s), since),
    away: (s) => {
      const seen = lastSeen(s);
      return seen === null || daysBetween(seen, today) >= AWAY_DAYS;
    },
  };

  const needle = search.trim().toLowerCase();
  const matching = students.data.filter(
    (s) =>
      isShown[show](s) &&
      (!needle ||
        [s.full_name, s.phone, s.city, s.email, s.interested_course_title].some((v) =>
          v?.toLowerCase().includes(needle),
        )),
  );
  // Newest first comes from the database.
  const list =
    order === 'joined'
      ? matching
      : [...matching].sort((a, b) =>
          order === 'watched'
            ? secondsWatchedIn(daysOf(b), fortnight) - secondsWatchedIn(daysOf(a), fortnight)
            : (lastSeen(b) ?? '').localeCompare(lastSeen(a) ?? ''),
        );

  const todayRows = rows.filter((row) => row.day === today);
  const total = students.data.length;
  const count = (key: Show) => students.data.filter(isShown[key]).length;
  const exportButton = (
    <Button
      label="Download list (Excel)"
      icon="download"
      variant="secondary"
      loading={exportCsv.isPending}
      disabled={total === 0}
      onPress={() =>
        exportCsv.mutate(
          { students: students.data, activity: byStudent, days: fortnight, since },
          { onError: (error) => showMessage('Could not export', toAppError(error).message) },
        )
      }
    />
  );

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <View style={styles.grow}>
          <AppText variant="title" accessibilityRole="header">
            {`${total} student${total === 1 ? '' : 's'}`}
          </AppText>
          <AppText color="textMuted">
            Who is learning, day by day. Tap a student for their courses, every day they were seen
            and what they watched.
          </AppText>
        </View>
        {isWide ? exportButton : null}
      </View>
      {isWide ? null : exportButton}

      {activity.isPending ? (
        <SkeletonRows count={3} />
      ) : activity.isError ? (
        <ErrorState error={activity.error} onRetry={() => void activity.refetch()} />
      ) : (
        <StudentsOverview
          test={closedTestProgress(
            students.data.flatMap((s) => (s.created_at ? [s.created_at] : [])),
            today,
          )}
          today={{
            seenToday: todayRows.filter((row) => activityLevel(row) !== 'none').length,
            studiedToday: todayRows.filter((row) => activityLevel(row) === 'studied').length,
            seenThisWeek: students.data.filter(isShown.week).length,
            secondsToday: todayRows.reduce((sum, row) => sum + row.secondsWatched, 0),
          }}
          counts={dailyCounts(rows, fortnight)}
        />
      )}

      <View style={styles.controls}>
        <AppText variant="heading" accessibilityRole="header">
          Every student
        </AppText>
        <SearchField
          placeholder="Search by name, mobile, village or course"
          value={search}
          onChangeText={setSearch}
        />
        <View style={[styles.segments, isWide && styles.segmentsWide]}>
          <View style={isWide ? styles.grow : undefined}>
            <SegmentedControl<Show>
              accessibilityLabel="Show"
              // Five on a phone: the counts go under the names.
              stacked={!isWide}
              segments={[
                { value: 'all', label: 'All', detail: String(total) },
                { value: 'today', label: 'Today', detail: String(count('today')) },
                { value: 'week', label: '7 days', detail: String(count('week')) },
                { value: 'daily', label: 'Daily', detail: String(count('daily')) },
                { value: 'away', label: 'Away', detail: String(count('away')) },
              ]}
              value={show}
              onChange={setShow}
            />
          </View>
          <View style={isWide ? styles.grow : undefined}>
            <SegmentedControl<Order>
              accessibilityLabel="Order"
              segments={[
                { value: 'active', label: 'Last seen' },
                { value: 'watched', label: 'Most watched' },
                { value: 'joined', label: 'Newest' },
              ]}
              value={order}
              onChange={setOrder}
            />
          </View>
        </View>
        {show === 'away' ? (
          <AppText variant="caption" color="textMuted">
            {`Not seen for ${AWAY_DAYS} days or more. A call may bring them back.`}
          </AppText>
        ) : null}
        {show === 'daily' && since[0] ? (
          <AppText variant="caption" color="textMuted">
            {dailyLine(
              since[0],
              count('daily'),
              students.data.filter(isShown.daily).filter(isShown.today).length,
            )}
          </AppText>
        ) : null}
      </View>
    </View>
  );

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, isWide && styles.contentWide]}
      data={list}
      keyExtractor={(s, index) => s.id ?? String(index)}
      keyboardShouldPersistTaps="handled"
      refreshing={students.isRefetching || activity.isRefetching}
      onRefresh={() => {
        void students.refetch();
        void activity.refetch();
      }}
      ListHeaderComponent={header}
      ListEmptyComponent={
        <EmptyState
          icon="account-search-outline"
          title={needle || show !== 'all' ? 'Nobody here' : 'No students yet'}
          message={
            needle || show !== 'all'
              ? undefined
              : 'Students appear here as soon as they sign in and fill the form.'
          }
        />
      }
      renderItem={({ item: s, index }) => (
        // Every row carries the sides of one shared surface; the first and last close it.
        // Drawing it per row keeps the list virtualised however many students there are.
        <View
          style={[
            styles.item,
            { backgroundColor: colors.surface, borderColor: colors.border },
            index === 0 && styles.first,
            index === list.length - 1 && styles.last,
          ]}>
          {index > 0 ? <Divider /> : null}
          <StudentRow
            student={s}
            activity={daysOf(s)}
            days={show === 'daily' ? since.slice(-14) : fortnight}
            showEmail={show === 'daily'}
            onPress={() => {
              if (s.id) router.push(routes.admin.student(s.id));
            }}
          />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: {
    width: '100%',
    maxWidth: MAX_WIDE_CONTENT_WIDTH,
    alignSelf: 'center',
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  contentWide: {
    paddingHorizontal: spacing.xxl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.xxxl,
  },
  header: { gap: spacing.xl, paddingBottom: spacing.lg },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1, minWidth: 0, gap: spacing.xs },
  controls: { gap: spacing.md },
  segments: { gap: spacing.md },
  segmentsWide: { flexDirection: 'row' },
  item: {
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  first: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  last: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
  },
});
