/**
 * Database rows → screen models. Kept free of Supabase so they can be unit-tested; the app's
 * repositories pass in the rows they fetched and a function that builds public file URLs.
 */
import type { Database, TableRow } from '../db';
import { IMAGE_WIDTHS } from '../images/image-url';
import { youtubeThumbnailUrl } from '../youtube/thumbnail';
import { toContentColor } from './colors';
import { groupLabel } from './tree';
import type {
  ContainerNode,
  ContentNode,
  CourseDetail,
  CourseSummary,
  Lesson,
  PdfLesson,
} from './types';

export type CourseRow = Pick<
  TableRow<'courses'>,
  | 'id'
  | 'title'
  | 'short_description'
  | 'thumbnail_path'
  | 'duration_text'
  | 'original_price_paise'
  | 'price_paise'
  | 'is_paid'
  | 'is_published'
  | 'coming_soon'
  | 'color'
  | 'text_color'
>;

export type LessonRow = Pick<
  TableRow<'lessons'>,
  | 'id'
  | 'kind'
  | 'title'
  | 'youtube_video_id'
  | 'duration_seconds'
  | 'thumbnail_url'
  | 'pdf_path'
  | 'pdf_size_bytes'
  | 'notes_lesson_id'
>;

type TreeReturn = Database['public']['Functions']['course_tree']['Returns'][number];

/**
 * A row of the `course_tree` function. The generated types call every column non-null; the
 * columns of the kinds a row is not (a test row's video columns, for example) are null.
 */
export type ContentTreeRow = {
  [K in keyof TreeReturn]: K extends
    'key' | 'depth' | 'position' | 'item_type' | 'item_id' | 'title'
    ? TreeReturn[K]
    : TreeReturn[K] | null;
};

export interface UrlBuilders {
  /**
   * The URL to show a course cover or banner at. `stored` is what the row holds: a Cloudinary
   * URL, or a path in the media bucket for pictures from before Cloudinary.
   */
  mediaUrl: (stored: string, width: number) => string;
  notesUrl: (path: string) => string;
}

export function toCourseSummary(
  row: CourseRow,
  urls: Pick<UrlBuilders, 'mediaUrl'>,
): CourseSummary {
  return {
    id: row.id,
    title: row.title,
    shortDescription: row.short_description,
    imageUrl: row.thumbnail_path ? urls.mediaUrl(row.thumbnail_path, IMAGE_WIDTHS.cover) : null,
    durationText: row.duration_text,
    originalPricePaise: row.original_price_paise,
    pricePaise: row.price_paise,
    isPaid: row.is_paid,
    isPublished: row.is_published,
    comingSoon: row.coming_soon,
    color: toContentColor(row.color),
    textColor: toContentColor(row.text_color),
  };
}

export function toPdfLesson(row: LessonRow, urls: Pick<UrlBuilders, 'notesUrl'>): PdfLesson | null {
  if (row.kind !== 'pdf' || !row.pdf_path) return null;
  return {
    kind: 'pdf',
    id: row.id,
    title: row.title,
    pdfUrl: urls.notesUrl(row.pdf_path),
    sizeBytes: row.pdf_size_bytes,
  };
}

/** `notesById` holds the PDF rows that videos point to; missing ones are hidden from the viewer. */
export function toLesson(
  row: LessonRow,
  notesById: ReadonlyMap<string, LessonRow>,
  urls: UrlBuilders,
): Lesson | null {
  if (row.kind === 'pdf') return toPdfLesson(row, urls);
  if (!row.youtube_video_id) return null;
  const notesRow = row.notes_lesson_id ? notesById.get(row.notes_lesson_id) : undefined;
  return {
    kind: 'video',
    id: row.id,
    title: row.title,
    youtubeVideoId: row.youtube_video_id,
    durationSeconds: row.duration_seconds,
    thumbnailUrl: row.thumbnail_url ?? youtubeThumbnailUrl(row.youtube_video_id),
    notes: notesRow ? toPdfLesson(notesRow, urls) : null,
  };
}

/** A tree row's video or PDF, with the notes the row carries. */
function lessonFromRow(row: ContentTreeRow, urls: UrlBuilders): Lesson | null {
  if (!row.lesson_kind) return null;
  const notes =
    row.notes_id && row.notes_title && row.notes_pdf_path
      ? new Map([
          [
            row.notes_id,
            {
              id: row.notes_id,
              kind: 'pdf' as const,
              title: row.notes_title,
              youtube_video_id: null,
              duration_seconds: null,
              thumbnail_url: null,
              pdf_path: row.notes_pdf_path,
              pdf_size_bytes: row.notes_size_bytes,
              notes_lesson_id: null,
            },
          ],
        ])
      : new Map<string, LessonRow>();
  return toLesson(
    {
      id: row.item_id,
      kind: row.lesson_kind,
      title: row.title,
      youtube_video_id: row.youtube_video_id,
      duration_seconds: row.duration_seconds,
      thumbnail_url: row.thumbnail_url,
      pdf_path: row.pdf_path,
      pdf_size_bytes: row.pdf_size_bytes,
      notes_lesson_id: row.notes_id,
    },
    notes,
    urls,
  );
}

function nodeFromRow(row: ContentTreeRow, urls: UrlBuilders): ContentNode | null {
  const base = { key: row.key, parentKey: row.parent_key, position: row.position };
  switch (row.item_type) {
    case 'course':
      return {
        ...base,
        type: 'course',
        id: row.item_id,
        title: row.title,
        description: row.description ?? '',
        label: row.title,
        color: toContentColor(row.color),
        textColor: toContentColor(row.text_color),
        children: [],
      };
    case 'section':
      return {
        ...base,
        type: 'group',
        id: row.item_id,
        level: row.level ?? 'unit',
        title: row.title,
        description: row.description ?? '',
        number: 0,
        label: row.title,
        color: toContentColor(row.color),
        textColor: toContentColor(row.text_color),
        children: [],
      };
    case 'lesson': {
      const lesson = lessonFromRow(row, urls);
      return lesson ? { ...base, type: 'lesson', lesson } : null;
    }
    case 'test':
      if (!row.test_starts_at || !row.test_ends_at || row.test_duration_minutes === null)
        return null;
      return {
        ...base,
        type: 'test',
        test: {
          id: row.item_id,
          title: row.title,
          durationMinutes: row.test_duration_minutes,
          startsAt: row.test_starts_at,
          endsAt: row.test_ends_at,
        },
      };
    default:
      return null;
  }
}

/**
 * The flat rows of `course_tree` as a tree, each level in the centre's order, with groups
 * numbered among their parent's groups of the same level ("Unit 1", "Unit 2", "Chapter 1").
 * Rows whose parent is missing (hidden from this viewer) are left out with everything below.
 */
export function toContentTree(rows: readonly ContentTreeRow[], urls: UrlBuilders): ContentNode[] {
  const byKey = new Map<string, ContentNode>();
  const roots: ContentNode[] = [];
  const ordered = [...rows].sort((a, b) => a.depth - b.depth || a.position - b.position);
  for (const row of ordered) {
    const node = nodeFromRow(row, urls);
    if (!node) continue;
    if (row.parent_key === null) {
      roots.push(node);
    } else {
      const parent = byKey.get(row.parent_key);
      if (!parent || (parent.type !== 'course' && parent.type !== 'group')) continue;
      parent.children.push(node);
    }
    byKey.set(node.key, node);
  }
  numberGroups(roots);
  return roots;
}

/** Numbers and labels groups level by level, within each parent. */
function numberGroups(nodes: ContentNode[]): void {
  nodes.sort((a, b) => a.position - b.position);
  const counts = new Map<string, number>();
  for (const node of nodes) {
    if (node.type === 'group') {
      const number = (counts.get(node.level) ?? 0) + 1;
      counts.set(node.level, number);
      node.number = number;
      node.label = groupLabel(node.level, number, node.title);
    }
    if (isContainer(node)) numberGroups(node.children);
  }
}

function isContainer(node: ContentNode): node is ContainerNode {
  return node.type === 'course' || node.type === 'group';
}

export function toCourseDetail(
  course: CourseRow & { about_points: string[] },
  treeRows: readonly ContentTreeRow[],
  urls: UrlBuilders,
): CourseDetail {
  return {
    ...toCourseSummary(course, urls),
    aboutPoints: course.about_points,
    contents: toContentTree(treeRows, urls),
  };
}
