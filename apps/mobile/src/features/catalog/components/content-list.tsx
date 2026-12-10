import {
  videoList,
  type ContainerNode,
  type ContentNode,
  type LessonProgress,
  type LiveMark,
  type VideoNode,
} from '@mcc/shared';
import { StyleSheet, View } from 'react-native';

import { EmptyState, ListGroup, spacing } from '@/ui';

import { ContainerPanel } from './container-panel';
import { contentRows } from './content-rows';

type Block = { kind: 'container'; node: ContainerNode } | { kind: 'items'; nodes: VideoNode[] };

/** Containers each get a panel; the videos between them share one list surface. */
function blocksOf(nodes: readonly (ContainerNode | VideoNode)[]): Block[] {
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
 * The Lessons tab: the videos, in the centre's order. Each unit, lesson, chapter or course
 * inside opens in place (the first one open), with its videos on single lines. PDF notes and
 * tests are on their own tabs, not here.
 */
export function ContentList({
  courseId,
  nodes,
  parentKey,
  progress,
  live,
}: {
  courseId: string;
  nodes: readonly ContentNode[];
  /** The page's own key; undefined on the course page. */
  parentKey: string | undefined;
  /** The student's progress, by lesson id. */
  progress?: ReadonlyMap<string, LessonProgress>;
  /** The videos that are live classes now or soon, by lesson id. */
  live?: ReadonlyMap<string, LiveMark> | undefined;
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
  const blocks = blocksOf(videoList(nodes));
  if (blocks.length === 0) {
    return (
      <EmptyState
        icon="play-box-multiple-outline"
        title="No videos here"
        message="This part has notes or tests only. They are on the Notes and Tests tabs."
      />
    );
  }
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
            progress={progress}
            live={live}
          />
        ) : (
          <ListGroup key={block.nodes[0]?.key ?? index}>
            {contentRows(block.nodes, { courseId, parentKey, progress, live })}
          </ListGroup>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
});
