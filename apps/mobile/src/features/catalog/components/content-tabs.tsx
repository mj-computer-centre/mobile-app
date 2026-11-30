import { notesIn, testsIn, type ContentNode } from '@mcc/shared';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useProgressByLesson } from '@/features/progress';
import { SegmentedControl, spacing } from '@/ui';

import { ContentList } from './content-list';
import { NotesList } from './notes-list';
import { TestsList } from './tests-list';
import { useTestLookup } from './use-test-lookup';

type Tab = 'lessons' | 'notes' | 'tests';

/**
 * What a course, unit, lesson or chapter holds, three ways: everything in order, only the notes,
 * or only the tests. The notes and tests include everything below, at any depth.
 */
export function ContentTabs({
  courseId,
  nodes,
  parentKey,
}: {
  courseId: string;
  nodes: readonly ContentNode[];
  parentKey: string | undefined;
}) {
  const [tab, setTab] = useState<Tab>('lessons');
  const tests = useTestLookup();
  const progress = useProgressByLesson();
  const noteCount = notesIn(nodes).length;
  const testCount = testsIn(nodes).length;

  return (
    <View style={styles.block}>
      <SegmentedControl<Tab>
        accessibilityLabel="Show"
        segments={[
          { value: 'lessons', label: 'Lessons' },
          { value: 'notes', label: noteCount ? `Notes (${noteCount})` : 'Notes' },
          { value: 'tests', label: testCount ? `Tests (${testCount})` : 'Tests' },
        ]}
        value={tab}
        onChange={setTab}
      />
      {tab === 'lessons' ? (
        <ContentList
          courseId={courseId}
          nodes={nodes}
          parentKey={parentKey}
          tests={tests}
          progress={progress}
        />
      ) : tab === 'notes' ? (
        <NotesList courseId={courseId} nodes={nodes} progress={progress} />
      ) : (
        <TestsList nodes={nodes} tests={tests} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.lg },
});
