import type { ContentNode, LessonProgress } from '@mcc/shared';
import { StyleSheet, View } from 'react-native';

import { EmptyState, ListGroup, spacing } from '@/ui';

import { ContainerPanel } from './container-panel';
import { contentRows } from './content-rows';
import type { TestLookup } from './use-test-lookup';

type Block =
  | { kind: 'container'; node: Extract<ContentNode, { type: 'course' | 'group' }> }
  | { kind: 'items'; nodes: ContentNode[] };

/** Containers each get a panel; videos, notes and tests between them share one list surface. */
function blocksOf(nodes: readonly ContentNode[]): Block[] {
  const blocks: Block[] = [];
  for (const node of nodes) {
    if (node.type === 'course' || node.type === 'group') {
      blocks.push({ kind: 'container', node });
      continue;
    }
    const last = blocks.at(-1);
    if (last?.kind === 'items') last.nodes.push(node);
    else blocks.push({ kind: 'items', nodes: [node] });
  }
  return blocks;
}

/**
 * The Lessons tab: everything in the centre's order. Each unit, lesson, chapter or course inside
 * opens in place (the first one open), and its videos and notes sit on single lines.
 */
export function ContentList({
  courseId,
  nodes,
  parentKey,
  tests,
  progress,
}: {
  courseId: string;
  nodes: readonly ContentNode[];
  /** The page's own key; undefined on the course page. */
  parentKey: string | undefined;
  tests: TestLookup;
  /** The student's progress, by lesson id. */
  progress?: ReadonlyMap<string, LessonProgress>;
}) {
  if (nodes.length === 0) {
    return (
      <EmptyState
        icon="book-open-outline"
        title="Lessons are being added"
        message="The centre has not added anything here yet. Check back soon."
      />
    );
  }
  const blocks = blocksOf(nodes);
  const firstContainer = blocks.findIndex((block) => block.kind === 'container');
  return (
    <View style={styles.list}>
      {blocks.map((block, index) =>
        block.kind === 'container' ? (
          <ContainerPanel
            key={block.node.key}
            courseId={courseId}
            node={block.node}
            open={index === firstContainer}
            tests={tests}
            progress={progress}
          />
        ) : (
          <ListGroup key={block.nodes[0]?.key ?? index}>
            {contentRows(block.nodes, { courseId, parentKey, tests, progress })}
          </ListGroup>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
});
