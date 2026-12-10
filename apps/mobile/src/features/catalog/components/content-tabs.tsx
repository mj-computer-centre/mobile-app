import { notesIn, testsIn, type ContentNode } from '@mcc/shared';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useLiveMarks } from '@/features/live';
import { useProgressByLesson } from '@/features/progress';
import { SegmentedControl, spacing } from '@/ui';

import { ContentList } from './content-list';
import { NotesList } from './notes-list';
import { TestsList } from './tests-list';
import { useTestLookup } from './use-test-lookup';

type Tab = 'lessons' | 'notes' | 'tests';

/**
 * What a course, unit, lesson or chapter holds, in three tabs: its videos (inside their units,
 * lessons and chapters), its PDF notes, and its tests. Each thing is on one tab only. The notes
 * and tests include everything below, at any depth.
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
  const live = useLiveMarks();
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
          progress={progress}
          live={live}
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
