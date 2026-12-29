import {
  toContentColor,
  toLesson,
  type ContentColor,
  type GroupLevel,
  type Lesson,
  type LessonRow,
} from '@mcc/shared';

import { LESSON_FIELDS } from '@/features/catalog';
import { run, runVoid } from '@/lib/data';
import { fileUrls } from '@/lib/file-urls';
import { supabase } from '@/lib/supabase';

/** Where things are being added: a course, or a unit, lesson or chapter. */
export type ContentParent =
  | { type: 'course'; id: string; title: string }
  | { type: 'section'; id: string; title: string; level: GroupLevel };

/** What `add_content` places: a course, a group, a video or PDF, or a test. */
export type ContentItemType = 'course' | 'section' | 'lesson' | 'test';

interface EntryBase {
  /** The row in course_items or section_items: what remove and reorder name. */
  entryId: string;
  position: number;
}

/** One thing a course or group holds, in the centre's order. */
export type ContentEntry =
  | (EntryBase & {
      type: 'course';
      id: string;
      title: string;
      isPublished: boolean;
      color: ContentColor | null;
      textColor: ContentColor | null;
    })
  | (EntryBase & {
      type: 'group';
      id: string;
      title: string;
      description: string;
      level: GroupLevel;
      /** The background colour the centre chose for it; null for none. */
      color: ContentColor | null;
      /** The colour of its title; null for the ordinary text colour. */
      textColor: ContentColor | null;
    })
  | (EntryBase & { type: 'lesson'; lesson: Lesson })
  | (EntryBase & {
      type: 'test';
      id: string;
      title: string;
      isPublished: boolean;
      startsAt: string;
      endsAt: string;
    });

interface ChildRows {
  section: {
    id: string;
    title: string;
    description: string;
    level: GroupLevel;
    color: string | null;
    text_color: string | null;
  } | null;
  lesson: LessonRow | null;
  test: {
    id: string;
    title: string;
    is_published: boolean;
    starts_at: string;
    ends_at: string;
  } | null;
}

interface EntryRow extends ChildRows {
  id: string;
  position: number;
  child_course?: {
    id: string;
    title: string;
    is_published: boolean;
    color: string | null;
    text_color: string | null;
  } | null;
}

const CHILD_FIELDS = `section:sections!{fk}(id, title, description, level, color, text_color),
  lesson:lessons(${LESSON_FIELDS}),
  test:tests(id, title, is_published, starts_at, ends_at)`;

/** Everything a course or group holds, in order, with each video's notes. */
export async function fetchContentEntries(parent: ContentParent): Promise<ContentEntry[]> {
  const db = supabase();
  // Embedded rows are shaped by hand (EntryRow): several foreign keys point at the same tables.
  const rows = (parent.type === 'course'
    ? await run(
        db
          .from('course_items')
          .select(
            `id, position,
               child_course:courses!course_items_child_course_id_fkey(id, title, is_published, color, text_color),
               ${CHILD_FIELDS.replace('{fk}', 'course_items_section_id_fkey')}`,
          )
          .eq('course_id', parent.id)
          .order('position'),
      )
    : await run(
        db
          .from('section_items')
          .select(
            `id, position, ${CHILD_FIELDS.replace('{fk}', 'section_items_child_section_id_fkey')}`,
          )
          .eq('section_id', parent.id)
          .order('position'),
      )) as unknown as EntryRow[];

  // A self-reference PostgREST cannot embed in the same request: notes come second.
  const noteIds = [
    ...new Set(
      rows.flatMap((row) => (row.lesson?.notes_lesson_id ? [row.lesson.notes_lesson_id] : [])),
    ),
  ];
  const notes: LessonRow[] = noteIds.length
    ? await run(db.from('lessons').select(LESSON_FIELDS).in('id', noteIds))
    : [];
  return toContentEntries(rows, new Map(notes.map((row) => [row.id, row])));
}

function toContentEntries(
  rows: EntryRow[],
  notesById: ReadonlyMap<string, LessonRow>,
): ContentEntry[] {
  const urls = fileUrls();
  return rows.flatMap((row): ContentEntry[] => {
    const base = { entryId: row.id, position: row.position };
    if (row.child_course) {
      return [
        {
          ...base,
          type: 'course',
          id: row.child_course.id,
          title: row.child_course.title,
          isPublished: row.child_course.is_published,
          color: toContentColor(row.child_course.color),
          textColor: toContentColor(row.child_course.text_color),
        },
      ];
    }
    if (row.section) {
      const { text_color: textColor, ...section } = row.section;
      return [
        {
          ...base,
          type: 'group',
          ...section,
          color: toContentColor(section.color),
          textColor: toContentColor(textColor),
        },
      ];
    }
    if (row.lesson) {
      const lesson = toLesson(row.lesson, notesById, urls);
      return lesson ? [{ ...base, type: 'lesson', lesson }] : [];
    }
    if (row.test) {
      return [
        {
          ...base,
          type: 'test',
          id: row.test.id,
          title: row.test.title,
          isPublished: row.test.is_published,
          startsAt: row.test.starts_at,
          endsAt: row.test.ends_at,
        },
      ];
    }
    return [];
  });
}

/** Adds items at the end, skipping any already there. Returns how many were added. */
export async function addContent(
  parent: ContentParent,
  itemType: ContentItemType,
  itemIds: string[],
): Promise<number> {
  if (itemIds.length === 0) return 0;
  return run(
    supabase().rpc('add_content', {
      p_parent_type: parent.type,
      p_parent_id: parent.id,
      p_item_type: itemType,
      p_item_ids: itemIds,
    }),
  );
}

/** Takes one entry out. What it named stays in the library and everywhere else it is used. */
export async function removeContent(parent: ContentParent, entryId: string): Promise<void> {
  await runVoid(
    supabase().rpc('remove_content', {
      p_parent_type: parent.type,
      p_parent_id: parent.id,
      p_entry_id: entryId,
    }),
  );
}

/** `entryIds` lists every entry of the parent, in the new order. */
export async function reorderContent(parent: ContentParent, entryIds: string[]): Promise<void> {
  await runVoid(
    supabase().rpc('reorder_content', {
      p_parent_type: parent.type,
      p_parent_id: parent.id,
      p_entry_ids: entryIds,
    }),
  );
}

/**
 * Makes a new unit, lesson or chapter at the end of the parent. Returns its id. Its colours are
 * saved straight after. If only that fails, the group is still made and this still succeeds:
 * an error here would invite making the group a second time, and the colours can be chosen
 * again on the group's page.
 */
export async function createGroup(
  parent: ContentParent,
  level: GroupLevel,
  title: string,
  description: string,
  color: ContentColor | null = null,
  textColor: ContentColor | null = null,
): Promise<string> {
  const db = supabase();
  const id = await run(
    db.rpc('create_group', {
      p_parent_type: parent.type,
      p_parent_id: parent.id,
      p_level: level,
      p_title: title.trim(),
      p_description: description.trim(),
    }),
  );
  if (color || textColor) {
    await runVoid(db.from('sections').update({ color, text_color: textColor }).eq('id', id)).catch(
      () => undefined,
    );
  }
  return id;
}

/** Topic-wise notes: attach a PDF to a video, or pass null to remove it. */
export async function setVideoNotes(
  videoLessonId: string,
  notesLessonId: string | null,
): Promise<void> {
  await runVoid(
    supabase().from('lessons').update({ notes_lesson_id: notesLessonId }).eq('id', videoLessonId),
  );
}
