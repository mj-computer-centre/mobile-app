import {
  activityLevel,
  addDays,
  describeDay,
  formatDay,
  formatWatchTime,
  indiaDay,
  type DailyActivity,
} from '@mcc/shared';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Divider, Icon, ListGroup, spacing, useTheme } from '@/ui';

import type { DayLesson } from '../activity-api';
import type { StudentTestRow } from '../student-api';
import { LEVEL_COLORS } from './activity-strip';

/** Days shown before "Show all". */
const FIRST_DAYS = 7;

function groupBy<T>(items: readonly T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) groups.set(key(item), [...(groups.get(key(item)) ?? []), item]);
  return groups;
}

/**
 * Every day the student was seen, newest first: what they did that day in a line, then each
 * video (with how long it played), each PDF and each test.
 */
export function DayByDay({
  days,
  lessons,
  tests,
  today,
}: {
  days: readonly DailyActivity[];
  lessons: readonly DayLesson[];
  tests: readonly StudentTestRow[];
  today: string;
}) {
  const [showAll, setShowAll] = useState(false);
  const seen = days
    .filter((day) => activityLevel(day) !== 'none')
    .sort((a, b) => b.day.localeCompare(a.day));
  if (seen.length === 0) {
    return <AppText color="textMuted">Not seen in the last 30 days.</AppText>;
  }
  const lessonsByDay = groupBy(lessons, (lesson) => lesson.day);
  const testsByDay = groupBy(tests, (test) => indiaDay(test.startedAt));
  const shown = showAll ? seen : seen.slice(0, FIRST_DAYS);

  return (
    <View style={styles.list}>
      <ListGroup>
        {shown.map((day, index) => (
          <View key={day.day}>
            {index > 0 ? <Divider inset={0} /> : null}
            <DayBlock
              day={day}
              lessons={lessonsByDay.get(day.day) ?? []}
              tests={testsByDay.get(day.day) ?? []}
              today={today}
            />
          </View>
        ))}
      </ListGroup>
      {seen.length > FIRST_DAYS ? (
        <Button
          label={showAll ? 'Show fewer days' : `Show all ${seen.length} days`}
          icon={showAll ? 'chevron-up' : 'chevron-down'}
          variant="secondary"
          compact
          onPress={() => setShowAll((value) => !value)}
          style={styles.more}
        />
      ) : null}
    </View>
  );
}

function DayBlock({
  day,
  lessons,
  tests,
  today,
}: {
  day: DailyActivity;
  lessons: readonly DayLesson[];
  tests: readonly StudentTestRow[];
  today: string;
}) {
  const { colors } = useTheme();
  const name =
    day.day === today ? 'Today' : day.day === addDays(today, -1) ? 'Yesterday' : formatDay(day.day);
  const where =
    day.onAndroid && day.onWeb
      ? 'the app and the website'
      : day.onAndroid
        ? 'the app'
        : day.onWeb
          ? 'the website'
          : null;
  // On a day of study, how often they came in; on other days the first line already says it.
  const studied = activityLevel(day) === 'studied';
  const visits =
    studied && day.appOpens > 0
      ? `Opened ${day.appOpens} time${day.appOpens === 1 ? '' : 's'}${where ? `, on ${where}` : ''}`
      : where
        ? `On ${where}`
        : null;
  return (
    <View style={styles.day}>
      <View style={styles.head}>
        <View style={[styles.dot, { backgroundColor: colors[LEVEL_COLORS[activityLevel(day)]] }]} />
        <AppText variant="bodyStrong">{name}</AppText>
        {name !== formatDay(day.day) ? (
          <AppText variant="caption" color="textMuted">
            {formatDay(day.day)}
          </AppText>
        ) : null}
      </View>
      <AppText variant="caption">{describeDay(day)}</AppText>
      {visits ? (
        <AppText variant="caption" color="textMuted">
          {visits}
        </AppText>
      ) : null}
      {lessons.length > 0 || tests.length > 0 ? (
        <View style={styles.items}>
          {lessons.map((lesson) => (
            <View key={lesson.lessonId} style={styles.item}>
              <Icon
                name={lesson.kind === 'video' ? 'play-circle-outline' : 'file-document-outline'}
                size={16}
                color={lesson.kind === 'video' ? 'primary' : 'danger'}
              />
              <AppText variant="caption" numberOfLines={1} style={styles.grow}>
                {lesson.title}
                {lesson.courseTitle ? (
                  <AppText variant="caption" color="textMuted">
                    {`  ${lesson.courseTitle}`}
                  </AppText>
                ) : null}
              </AppText>
              <AppText variant="caption" color="textMuted">
                {lesson.kind === 'video' && lesson.secondsWatched > 0
                  ? formatWatchTime(lesson.secondsWatched)
                  : 'opened'}
              </AppText>
            </View>
          ))}
          {tests.map((test) => (
            <View key={test.attemptId} style={styles.item}>
              <Icon name="clipboard-text-outline" size={16} color="success" />
              <AppText variant="caption" numberOfLines={1} style={styles.grow}>
                {test.title}
              </AppText>
              <AppText variant="caption" color="textMuted">
                {test.isFinished ? `${test.score} of ${test.totalMarks} marks` : 'not finished'}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  more: { alignSelf: 'flex-start' },
  day: { padding: spacing.lg, gap: spacing.xs },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  items: { gap: spacing.xs, paddingTop: spacing.xs },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  grow: { flex: 1, minWidth: 0 },
});
