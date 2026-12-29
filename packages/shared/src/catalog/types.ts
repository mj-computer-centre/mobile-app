/** What screens work with. Repositories map database rows into these (see mappers.ts). */
import type { GroupLevel } from '../db';
import type { ContentColor } from './colors';

/**
 * The phone keeps these shapes on disk between app updates (apps/mobile/src/lib/query-persister.ts).
 * Add one whenever a shape below changes, so an update drops the old copies instead of reading
 * them as the new shape. Version 1 held a course's `units`; version 2 holds its `contents` tree,
 * and a build that read a version 1 copy as version 2 closed the moment a course opened.
 * Version 3 adds `comingSoon` to every course. Version 4 adds `color` to every course and to
 * the courses and groups inside one. Version 5 adds `textColor` beside it.
 */
export const CATALOG_CACHE_VERSION = 5;

export interface CourseSummary {
  id: string;
  title: string;
  shortDescription: string;
  imageUrl: string | null;
  durationText: string;
  /** Crossed-out "was" price on the card, in paise. */
  originalPricePaise: number | null;
  pricePaise: number;
  isPaid: boolean;
  isPublished: boolean;
  /** Announced, not open yet: the card shows, what it holds does not (until staff open it). */
  comingSoon: boolean;
  /** The background colour the centre chose for its card; null for none. */
  color: ContentColor | null;
  /** The colour the centre chose for its title; null for the ordinary text colour. */
  textColor: ContentColor | null;
}

export interface PdfLesson {
  kind: 'pdf';
  id: string;
  title: string;
  pdfUrl: string;
  sizeBytes: number | null;
}

export interface VideoLesson {
  kind: 'video';
  id: string;
  title: string;
  youtubeVideoId: string;
  durationSeconds: number | null;
  thumbnailUrl: string;
  /** Topic-wise notes attached to this video, when there are any the viewer may see. */
  notes: PdfLesson | null;
}

/** A video or a PDF: what the student actually opens. */
export type Lesson = VideoLesson | PdfLesson;

/** A test placed somewhere in a course. Its status for the student comes from `my_tests`. */
export interface TestStub {
  id: string;
  title: string;
  durationMinutes: number;
  startsAt: string;
  endsAt: string;
}

/**
 * One place in a course's tree. `key` is unique within the course (a group used twice gets two
 * keys); `parentKey` is null for what sits straight in the course.
 */
interface NodeBase {
  key: string;
  parentKey: string | null;
  position: number;
}

/** A course inside a course: ADCA holds DCA, DFA and DDTP. */
export interface CourseNode extends NodeBase {
  type: 'course';
  id: string;
  title: string;
  description: string;
  /** Shown as is: "DCA". */
  label: string;
  /** The background colour the centre chose for it; null for none. */
  color: ContentColor | null;
  /** The colour the centre chose for its title; null for the ordinary text colour. */
  textColor: ContentColor | null;
  children: ContentNode[];
}

/** A unit, lesson or chapter. */
export interface GroupNode extends NodeBase {
  type: 'group';
  id: string;
  level: GroupLevel;
  title: string;
  description: string;
  /** 1 for the first unit among its parent's units, and so on. */
  number: number;
  /** "Unit 3 – MS Office", "Chapter 2 – Tables". */
  label: string;
  /** The background colour the centre chose for it; null for none. */
  color: ContentColor | null;
  /** The colour the centre chose for its title; null for the ordinary text colour. */
  textColor: ContentColor | null;
  children: ContentNode[];
}

export interface LessonNode extends NodeBase {
  type: 'lesson';
  lesson: Lesson;
}

export interface TestNode extends NodeBase {
  type: 'test';
  test: TestStub;
}

/** Something that holds other things: a course inside the course, or a unit, lesson or chapter. */
export type ContainerNode = CourseNode | GroupNode;
export type ContentNode = ContainerNode | LessonNode | TestNode;

export interface CourseDetail extends CourseSummary {
  aboutPoints: string[];
  /** What the course holds, in the centre's order, to any depth. */
  contents: ContentNode[];
}

export interface LessonContext {
  course: CourseDetail;
  lesson: Lesson;
  /** The unit, lesson or chapter (or course inside the course) holding the lesson; null when it
   * sits straight in the course. */
  parent: ContainerNode | null;
  /** What sits beside the lesson, in order: the parent's contents. */
  siblings: ContentNode[];
  /** From the top of the course down to the parent. */
  trail: ContainerNode[];
  /** The next video in course order, for auto-play; null at the end of the course. */
  nextVideo: VideoLesson | null;
}
