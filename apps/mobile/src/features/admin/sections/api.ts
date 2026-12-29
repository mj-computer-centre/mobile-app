import type { ContentColor, GroupLevel, SectionFormValues } from '@mcc/shared';

import { run, runVoid } from '@/lib/data';
import { supabase } from '@/lib/supabase';

/** A unit, lesson or chapter. What it holds comes from the content area (../content). */
export interface SectionDetail {
  id: string;
  title: string;
  description: string;
  level: GroupLevel;
  /**
   * The name of its background colour as stored; null for none. A string, not a colour this
   * build knows: the form saves it back untouched unless another is chosen.
   */
  color: string | null;
  /** The name of its title's colour as stored, in the same way. */
  textColor: string | null;
}

export async function fetchSectionDetail(sectionId: string): Promise<SectionDetail> {
  const row = await run(
    supabase()
      .from('sections')
      .select('id, title, description, level, color, text_color')
      .eq('id', sectionId)
      .single(),
  );
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    level: row.level,
    color: row.color,
    textColor: row.text_color,
  };
}

export async function updateSection(sectionId: string, values: SectionFormValues): Promise<void> {
  await runVoid(
    supabase()
      .from('sections')
      .update({
        title: values.title.trim(),
        description: values.description.trim(),
        color: values.color,
        text_color: values.textColor,
      })
      .eq('id', sectionId),
  );
}

/**
 * Makes a group a unit, lesson or chapter. The database refuses (level_conflict) when that would
 * put it inside something smaller, or something bigger inside it.
 */
export async function setSectionLevel(sectionId: string, level: GroupLevel): Promise<void> {
  await runVoid(supabase().from('sections').update({ level }).eq('id', sectionId));
}

/** Makes a unit, lesson or chapter in the library, in no course yet. Returns its id. */
export async function createLibraryGroup(
  level: GroupLevel,
  title: string,
  color: ContentColor | null = null,
  textColor: ContentColor | null = null,
): Promise<string> {
  const row = await run(
    supabase()
      .from('sections')
      .insert({ title: title.trim(), level, color, text_color: textColor })
      .select('id')
      .single(),
  );
  return row.id;
}

/** Deletes the group everywhere it is used. What it held stays in the library. */
export async function deleteSection(sectionId: string): Promise<void> {
  await runVoid(supabase().from('sections').delete().eq('id', sectionId));
}

export interface LibrarySection {
  id: string;
  title: string;
  description: string;
  level: GroupLevel;
  /** Courses and groups that hold it. */
  placeCount: number;
}

export async function fetchLibrarySections(): Promise<LibrarySection[]> {
  const db = supabase();
  const [sections, usage] = await Promise.all([
    run(db.from('sections').select('id, title, description, level').order('title')),
    // course_count counts every place: courses and groups (the name is kept for older builds).
    run(db.from('section_usage').select('section_id, course_count')),
  ]);
  const counts = new Map(usage.map((row) => [row.section_id, row.course_count ?? 0]));
  return sections.map((section) => ({ ...section, placeCount: counts.get(section.id) ?? 0 }));
}
