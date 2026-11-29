import { LEVEL_NAMES, type ContainerNode } from '@mcc/shared';

import type { IconName } from '@/ui';

/** The icon of a course inside a course, a unit, a lesson or a chapter. */
export function containerIcon(node: ContainerNode): IconName {
  if (node.type === 'course') return 'school-outline';
  if (node.level === 'unit') return 'book-open-page-variant-outline';
  if (node.level === 'lesson') return 'book-outline';
  return 'bookmark-outline';
}

/** "Course", "Unit", "Lesson" or "Chapter". */
export function containerKind(node: ContainerNode): string {
  return node.type === 'course' ? 'Course' : LEVEL_NAMES[node.level];
}
