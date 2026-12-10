/**
 * Walking a course's tree: what comes in what order, where something sits, what a block holds.
 * Courses can hold courses, units, lessons, chapters, videos, PDFs and tests; any level can be
 * skipped (docs/architecture/data-model.md, ADR 0014).
 */
import type { GroupLevel } from '../db';
import type {
  ContainerNode,
  ContentNode,
  CourseDetail,
  Lesson,
  LessonContext,
  LessonNode,
  PdfLesson,
  TestStub,
  VideoLesson,
} from './types';

export const GROUP_LEVELS: readonly GroupLevel[] = ['unit', 'lesson', 'chapter'];

export const LEVEL_NAMES: Record<GroupLevel, string> = {
  unit: 'Unit',
  lesson: 'Lesson',
  chapter: 'Chapter',
};

export const LEVEL_NAMES_PLURAL: Record<GroupLevel, string> = {
  unit: 'units',
  lesson: 'lessons',
  chapter: 'chapters',
};

const LEVEL_RANK: Record<GroupLevel, number> = { unit: 1, lesson: 2, chapter: 3 };

/** "Unit 3 – MS Office". */
export function groupLabel(level: GroupLevel, number: number, title: string): string {
  return `${LEVEL_NAMES[level]} ${number} – ${title}`;
}

/** What may be placed in a course or a group: smaller levels only; only a course holds courses. */
export function allowedChildLevels(
  parent: { type: 'course' } | { type: 'group'; level: GroupLevel },
): GroupLevel[] {
  if (parent.type === 'course') return [...GROUP_LEVELS];
  return GROUP_LEVELS.filter((level) => LEVEL_RANK[level] > LEVEL_RANK[parent.level]);
}

export function byPosition<T extends { position: number }>(a: T, b: T): number {
  return a.position - b.position;
}

export function isContainer(node: ContentNode): node is ContainerNode {
  return node.type === 'course' || node.type === 'group';
}

/** A video's place in a list. */
export type VideoNode = LessonNode & { lesson: VideoLesson };

/**
 * What a list of lessons shows: the videos, and the courses, units, lessons and chapters that
 * hold more. PDF notes have the Notes tab and tests the Tests tab, and are not repeated among
 * the videos (the centre asked for that: a student looking for a video reads only videos).
 */
export function videoList(nodes: readonly ContentNode[]): (ContainerNode | VideoNode)[] {
  return nodes.filter(
    (node): node is ContainerNode | VideoNode =>
      isContainer(node) || (node.type === 'lesson' && node.lesson.kind === 'video'),
  );
}

export interface Placed<T> {
  item: T;
  /** The containers above it, from the top of the list walked down to its own parent. */
  trail: ContainerNode[];
}

/** Every node under `nodes`, depth first, in the order a student meets them. */
export function walk(
  nodes: readonly ContentNode[],
  trail: ContainerNode[] = [],
): Placed<ContentNode>[] {
  return nodes.flatMap((node) => [
    { item: node, trail },
    ...(isContainer(node) ? walk(node.children, [...trail, node]) : []),
  ]);
}

/** Every video and PDF under `nodes`, in order. A lesson used twice appears twice. */
export function lessonsInOrder(nodes: readonly ContentNode[]): Placed<Lesson>[] {
  return walk(nodes).flatMap(({ item, trail }) =>
    item.type === 'lesson' ? [{ item: item.lesson, trail }] : [],
  );
}

export function firstVideo(nodes: readonly ContentNode[]): VideoLesson | null {
  for (const { item } of lessonsInOrder(nodes)) {
    if (item.kind === 'video') return item;
  }
  return null;
}

/** Total seconds of video under `nodes`, for "3 h 20 min of video". */
export function totalVideoSeconds(nodes: readonly ContentNode[]): number {
  return lessonsInOrder(nodes).reduce(
    (sum, { item }) => sum + (item.kind === 'video' ? (item.durationSeconds ?? 0) : 0),
    0,
  );
}

/** The node with this key, anywhere under `nodes`. */
export function findNode(nodes: readonly ContentNode[], key: string): ContentNode | null {
  for (const { item } of walk(nodes)) {
    if (item.key === key) return item;
  }
  return null;
}

/** The containers from the top down to (and including) the one with this key. */
export function trailTo(nodes: readonly ContentNode[], key: string): ContainerNode[] {
  for (const { item, trail } of walk(nodes)) {
    if (item.key === key) return isContainer(item) ? [...trail, item] : trail;
  }
  return [];
}

export interface ContentCounts {
  courses: number;
  units: number;
  lessons: number;
  chapters: number;
  videos: number;
  /** PDFs on their own and notes attached to videos, each counted once. */
  notes: number;
  tests: number;
}

export function countContent(nodes: readonly ContentNode[]): ContentCounts {
  const counts: ContentCounts = {
    courses: 0,
    units: 0,
    lessons: 0,
    chapters: 0,
    videos: 0,
    notes: notesIn(nodes).length,
    tests: testsIn(nodes).length,
  };
  const videos = new Set<string>();
  for (const { item } of walk(nodes)) {
    if (item.type === 'course') counts.courses += 1;
    else if (item.type === 'group')
      counts[`${item.level}s` as 'units' | 'lessons' | 'chapters'] += 1;
    else if (item.type === 'lesson' && item.lesson.kind === 'video') videos.add(item.lesson.id);
  }
  counts.videos = videos.size;
  return counts;
}

/** "2 units · 14 videos · 6 notes · 1 test": the parts that are not zero. */
export function describeCounts(counts: ContentCounts): string {
  const parts: [number, string, string][] = [
    [counts.courses, 'course', 'courses'],
    [counts.units, 'unit', 'units'],
    [counts.lessons, 'lesson', 'lessons'],
    [counts.chapters, 'chapter', 'chapters'],
    [counts.videos, 'video', 'videos'],
    [counts.notes, 'PDF', 'PDFs'],
    [counts.tests, 'test', 'tests'],
  ];
  return parts
    .filter(([count]) => count > 0)
    .map(([count, one, many]) => `${count} ${count === 1 ? one : many}`)
    .join(' · ');
}

export interface PlacedNote {
  pdf: PdfLesson;
  /** The containers above it, within the list it was collected from. */
  trail: ContainerNode[];
  /** The video it is attached to, for notes that come with a video. */
  video: VideoLesson | null;
}

/** Every PDF under `nodes`, on its own or attached to a video, once each, in course order. */
export function notesIn(nodes: readonly ContentNode[]): PlacedNote[] {
  const seen = new Set<string>();
  const notes: PlacedNote[] = [];
  for (const { item, trail } of lessonsInOrder(nodes)) {
    const pdf = item.kind === 'pdf' ? item : item.notes;
    if (!pdf || seen.has(pdf.id)) continue;
    seen.add(pdf.id);
    notes.push({ pdf, trail, video: item.kind === 'video' ? item : null });
  }
  return notes;
}

export interface NotesSection {
  /** The container the notes sit in; null for notes straight in the list. */
  key: string | null;
  /** "Unit 1 – MS Word › Chapter 2 – Tables"; empty for notes straight in the list. */
  heading: string;
  notes: PlacedNote[];
}

/** The notes under `nodes`, grouped by the unit, lesson or chapter they sit in. */
export function notesBySection(nodes: readonly ContentNode[]): NotesSection[] {
  const sections: NotesSection[] = [];
  for (const note of notesIn(nodes)) {
    const parent = note.trail.at(-1) ?? null;
    const key = parent?.key ?? null;
    let section = sections.find((candidate) => candidate.key === key);
    if (!section) {
      section = { key, heading: note.trail.map((node) => node.label).join(' › '), notes: [] };
      sections.push(section);
    }
    section.notes.push(note);
  }
  return sections;
}

export interface PlacedTest {
  test: TestStub;
  trail: ContainerNode[];
}

/** Every test under `nodes`, once each, in course order. */
export function testsIn(nodes: readonly ContentNode[]): PlacedTest[] {
  const seen = new Set<string>();
  const tests: PlacedTest[] = [];
  for (const { item, trail } of walk(nodes)) {
    if (item.type !== 'test' || seen.has(item.test.id)) continue;
    seen.add(item.test.id);
    tests.push({ test: item.test, trail });
  }
  return tests;
}

/**
 * Where a lesson sits in a course and what plays after it. When the same lesson appears in two
 * places in one course, `preferredParentKey` picks the place the student opened it from.
 */
export function findLessonContext(
  course: CourseDetail,
  lessonId: string,
  preferredParentKey?: string,
): LessonContext | null {
  const ordered = lessonsInOrder(course.contents);
  const matches = ordered
    .map((entry, index) => ({ ...entry, index }))
    .filter((entry) => entry.item.id === lessonId);
  const match =
    matches.find((entry) => (entry.trail.at(-1)?.key ?? null) === (preferredParentKey ?? null)) ??
    matches[0];
  if (!match) return null;

  const parent = match.trail.at(-1) ?? null;
  let nextVideo: VideoLesson | null = null;
  for (const entry of ordered.slice(match.index + 1)) {
    if (entry.item.kind === 'video') {
      nextVideo = entry.item;
      break;
    }
  }
  return {
    course,
    lesson: match.item,
    parent,
    siblings: parent ? parent.children : course.contents,
    trail: match.trail,
    nextVideo,
  };
}

/** The key of the container a lesson was opened from, for the next lesson's link. */
export function parentKeyOf(trail: readonly ContainerNode[]): string | undefined {
  return trail.at(-1)?.key;
}
