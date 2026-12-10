import type { ContainerNode, LessonProgress, LiveMark, VideoNode } from '@mcc/shared';
import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';

import { routes } from '@/lib/routes';

import { ContainerRow } from './container-row';
import { LessonRow } from './lesson-row';

export interface ContentRowsOptions {
  courseId: string;
  /** The key of the place these rows sit in, so a video knows where it was opened from. */
  parentKey: string | undefined;
  /** The video playing now, highlighted in the list under the player. */
  activeLessonId?: string | undefined;
  /** How a video opens: pushed from a course page, replacing the player under the player. */
  replaceOnOpen?: boolean;
  /** The student's progress, by lesson id: a Watched badge, how far into a video. */
  progress?: ReadonlyMap<string, LessonProgress> | undefined;
  /** The videos that are live classes now or soon, by lesson id. */
  live?: ReadonlyMap<string, LiveMark> | undefined;
}

/**
 * One row per node, for inside a ListGroup: a course, unit, lesson or chapter opens its own
 * page; a video plays. Notes and tests are not here: they have their own tabs (`videoList`
 * leaves them out).
 */
export function contentRows(
  nodes: readonly (ContainerNode | VideoNode)[],
  options: ContentRowsOptions,
): ReactNode[] {
  const { courseId, parentKey, activeLessonId, replaceOnOpen = false, progress, live } = options;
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
    const { lesson } = node;
    return (
      <LessonRow
        key={node.key}
        lesson={lesson}
        active={lesson.id === activeLessonId}
        progress={progress?.get(lesson.id)}
        live={live?.get(lesson.id)}
        onPress={() => go(routes.lesson(courseId, lesson.id, parentKey))}
      />
    );
  });
}
