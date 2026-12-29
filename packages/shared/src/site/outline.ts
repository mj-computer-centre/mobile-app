/**
 * The public website's view of a course: the titles of everything in it, at every depth,
 * without anything that plays (see supabase/migrations/20261129000200_content_tree_access.sql).
 */
import type { Database, GroupLevel, LessonKind } from '../db';
import { toContentColor, type ContentColor } from '../catalog/colors';
import { groupLabel } from '../catalog/tree';

type PublicTreeReturn = Database['public']['Functions']['public_course_tree']['Returns'][number];

/** A row of the `public_course_tree` function; columns of other kinds are null. */
export type PublicTreeRow = {
  [K in keyof PublicTreeReturn]: K extends 'key' | 'depth' | 'position' | 'item_type' | 'title'
    ? PublicTreeReturn[K]
    : PublicTreeReturn[K] | null;
};

export type OutlineNode =
  | {
      type: 'course';
      key: string;
      title: string;
      label: string;
      color: ContentColor | null;
      textColor: ContentColor | null;
      children: OutlineNode[];
    }
  | {
      type: 'group';
      key: string;
      level: GroupLevel;
      title: string;
      label: string;
      color: ContentColor | null;
      textColor: ContentColor | null;
      children: OutlineNode[];
    }
  | {
      type: 'lesson';
      key: string;
      title: string;
      kind: LessonKind;
      durationSeconds: number | null;
      hasNotes: boolean;
    }
  | { type: 'test'; key: string; title: string; durationMinutes: number | null };

export interface CourseOutline {
  contents: OutlineNode[];
  courseCount: number;
  unitCount: number;
  videoCount: number;
  pdfCount: number;
  testCount: number;
  totalVideoSeconds: number;
}

/** The flat rows as a tree, in order, with units, lessons and chapters numbered and labelled. */
export function toCourseOutline(rows: readonly PublicTreeRow[]): CourseOutline {
  const byKey = new Map<string, OutlineNode & { position: number }>();
  const roots: (OutlineNode & { position: number })[] = [];
  const ordered = [...rows].sort((a, b) => a.depth - b.depth || a.position - b.position);
  for (const row of ordered) {
    let node: OutlineNode;
    if (row.item_type === 'course') {
      node = {
        type: 'course',
        key: row.key,
        title: row.title,
        label: row.title,
        color: toContentColor(row.color),
        textColor: toContentColor(row.text_color),
        children: [],
      };
    } else if (row.item_type === 'section') {
      node = {
        type: 'group',
        key: row.key,
        level: row.level ?? 'unit',
        title: row.title,
        label: row.title,
        color: toContentColor(row.color),
        textColor: toContentColor(row.text_color),
        children: [],
      };
    } else if (row.item_type === 'lesson' && row.lesson_kind) {
      node = {
        type: 'lesson',
        key: row.key,
        title: row.title,
        kind: row.lesson_kind,
        durationSeconds: row.duration_seconds,
        hasNotes: row.has_notes ?? false,
      };
    } else if (row.item_type === 'test') {
      node = {
        type: 'test',
        key: row.key,
        title: row.title,
        durationMinutes: row.test_duration_minutes,
      };
    } else {
      continue;
    }
    const placed = Object.assign(node, { position: row.position });
    if (row.parent_key === null) {
      roots.push(placed);
    } else {
      const parent = byKey.get(row.parent_key);
      if (!parent || (parent.type !== 'course' && parent.type !== 'group')) continue;
      parent.children.push(placed);
    }
    byKey.set(row.key, placed);
  }

  const counts = { courseCount: 0, unitCount: 0, videoCount: 0, pdfCount: 0, testCount: 0 };
  let totalVideoSeconds = 0;
  const finish = (nodes: OutlineNode[]) => {
    (nodes as (OutlineNode & { position: number })[]).sort((a, b) => a.position - b.position);
    const numbers = new Map<GroupLevel, number>();
    for (const node of nodes) {
      if (node.type === 'group') {
        const number = (numbers.get(node.level) ?? 0) + 1;
        numbers.set(node.level, number);
        node.label = groupLabel(node.level, number, node.title);
        if (node.level === 'unit') counts.unitCount += 1;
        finish(node.children);
      } else if (node.type === 'course') {
        counts.courseCount += 1;
        finish(node.children);
      } else if (node.type === 'lesson') {
        if (node.kind === 'video') {
          counts.videoCount += 1;
          totalVideoSeconds += node.durationSeconds ?? 0;
          if (node.hasNotes) counts.pdfCount += 1;
        } else {
          counts.pdfCount += 1;
        }
      } else {
        counts.testCount += 1;
      }
    }
  };
  finish(roots);
  return { contents: roots, ...counts, totalVideoSeconds };
}

/** Numbers shown on the website. All come from the database; none are invented. */
export interface SiteStats {
  courses: number;
  videos: number;
  notes: number;
  tests: number;
}
