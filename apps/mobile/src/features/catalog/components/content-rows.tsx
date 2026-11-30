import type { ContentNode, LessonProgress } from '@mcc/shared';
import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';

import { routes } from '@/lib/routes';

import { ContainerRow } from './container-row';
import { LessonRow } from './lesson-row';
import { TestItemRow } from './test-item-row';
import type { TestLookup } from './use-test-lookup';

export interface ContentRowsOptions {
  courseId: string;
  /** The key of the place these rows sit in, so a video knows where it was opened from. */
  parentKey: string | undefined;
  tests: TestLookup;
  /** The video playing now, highlighted in the list under the player. */
  activeLessonId?: string | undefined;
  /** How a video opens: pushed from a course page, replacing the player under the player. */
  replaceOnOpen?: boolean;
  /** The student's progress, by lesson id: Watched and Opened badges, how far into a video. */
  progress?: ReadonlyMap<string, LessonProgress> | undefined;
}

/**
 * One row per node, for inside a ListGroup: a course, unit, lesson or chapter opens its own page;
 * a video plays; a PDF opens; a test opens its page.
 */
export function contentRows(
  nodes: readonly ContentNode[],
  options: ContentRowsOptions,
): ReactNode[] {
  const { courseId, parentKey, tests, activeLessonId, replaceOnOpen = false, progress } = options;
  const go = (href: Href) => (replaceOnOpen ? router.replace(href) : router.push(href));
  return nodes.map((node) => {
    if (node.type === 'course' || node.type === 'group') {
      return (
        <ContainerRow
          key={node.key}
          node={node}
          onPress={() => router.push(routes.coursePart(courseId, node.key))}
        />
      );
    }
    if (node.type === 'test') {
      return (
        <TestItemRow
          key={node.key}
          test={node.test}
          tests={tests}
          onPress={() => router.push(routes.test(node.test.id))}
        />
      );
    }
    const { lesson } = node;
    return (
      <LessonRow
        key={node.key}
        lesson={lesson}
        active={lesson.id === activeLessonId}
        progress={progress?.get(lesson.id)}
        onPress={() =>
          lesson.kind === 'video'
            ? go(routes.lesson(courseId, lesson.id, parentKey))
            : router.push(routes.notes(courseId, lesson.id))
        }
      />
    );
  });
}
