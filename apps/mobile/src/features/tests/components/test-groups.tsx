import { groupTests, type MyTest } from '@mcc/shared';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { routes } from '@/lib/routes';
import { EmptyState, ListGroup, MAX_CONTENT_WIDTH, SectionHeader, spacing, useLayout } from '@/ui';

import { TestRow } from './test-row';

interface TestSection {
  key: string;
  title: string;
  description?: string;
  tests: MyTest[];
}

/**
 * Every test the centre has published, grouped by what the student can do about it now. The
 * groups follow the clock, so a test moves from "Coming up" to "Open now" by itself.
 */
export function TestGroups({
  tests,
  now,
  staff,
}: {
  tests: MyTest[];
  /** The server's time, from useServerNow. */
  now: number;
  staff: boolean;
}) {
  const { isWide } = useLayout();
  const groups = groupTests(tests, now);
  // What can be done now and next; then what is behind the student.
  const ahead: TestSection[] = [
    {
      key: 'now',
      title: 'Open now',
      description: 'Start or carry on before they close.',
      tests: groups.now,
    },
    { key: 'upcoming', title: 'Coming up', tests: groups.upcoming },
  ].filter((section) => section.tests.length > 0);
  const behind: TestSection[] = [
    {
      key: 'late',
      title: 'Missed, but still open to you',
      description: 'The centre lets you take these late.',
      tests: groups.late,
    },
    { key: 'past', title: 'Past tests', tests: groups.past },
  ].filter((section) => section.tests.length > 0);

  const renderSection = (section: TestSection) => (
    <View key={section.key} style={styles.section}>
      <SectionHeader title={section.title} description={section.description} />
      <ListGroup>
        {section.tests.map((test) => (
          <TestRow
            key={test.id}
            test={test}
            now={now}
            onPress={() => router.push(routes.test(test.id))}
          />
        ))}
      </ListGroup>
    </View>
  );

  if (ahead.length === 0 && behind.length === 0) {
    return (
      <EmptyState
        icon="clipboard-text-clock-outline"
        title="No tests yet"
        message={
          staff
            ? 'Press “New test” to set the first one. It shows here once you switch on “Show to students”.'
            : 'When the centre sets a test, it will appear here.'
        }
      />
    );
  }
  // Two columns on a wide screen: what is ahead on the left, what is behind on the right.
  if (isWide && ahead.length > 0 && behind.length > 0) {
    return (
      <View style={styles.columns}>
        <View style={styles.column}>{ahead.map(renderSection)}</View>
        <View style={styles.column}>{behind.map(renderSection)}</View>
      </View>
    );
  }
  return (
    <View style={[styles.stack, isWide && styles.single]}>
      {[...ahead, ...behind].map(renderSection)}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xxl },
  column: { flex: 1, minWidth: 0, gap: spacing.xl },
  stack: { gap: spacing.xl },
  // One column of rows reads better at a page's width than stretched across a desktop.
  single: { width: '100%', maxWidth: MAX_CONTENT_WIDTH },
});
