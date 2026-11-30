import {
  IMAGE_WIDTHS,
  toCourseDetail,
  toCourseSummary,
  type ContentTreeRow,
  type CourseDetail,
  type CourseSummary,
} from '@mcc/shared';

import { run } from '@/lib/data';
import { fileUrls } from '@/lib/file-urls';
import { supabase } from '@/lib/supabase';

export const COURSE_FIELDS =
  'id, title, short_description, thumbnail_path, duration_text, original_price_paise, price_paise, is_paid, is_published, coming_soon';
export const LESSON_FIELDS =
  'id, kind, title, youtube_video_id, duration_seconds, thumbnail_url, pdf_path, pdf_size_bytes, notes_lesson_id';

/** Published courses in the owner's chosen order. Staff get drafts too (row-level security). */
export async function fetchCourses(
  options: { includeDrafts?: boolean } = {},
): Promise<CourseSummary[]> {
  let query = supabase().from('courses').select(COURSE_FIELDS);
  if (!options.includeDrafts) query = query.eq('is_published', true);
  const rows = await run(query.order('sort_order').order('created_at'));
  const urls = fileUrls();
  return rows.map((row) => toCourseSummary(row, urls));
}

/**
 * A course with everything in it, to any depth: the course row and its tree (`course_tree`,
 * one row per place, with each video's notes) side by side. Row-level security leaves out what
 * the viewer may not see.
 */
export async function fetchCourseDetail(courseId: string): Promise<CourseDetail> {
  const db = supabase();
  const [course, tree] = await Promise.all([
    run(db.from('courses').select(`${COURSE_FIELDS}, about_points`).eq('id', courseId).single()),
    run(db.rpc('course_tree', { p_course_id: courseId })),
  ]);
  // The generated types call every column of a function's result non-null; ContentTreeRow says
  // which can be null, and the mapper (unit-tested in @mcc/shared) handles them.
  return toCourseDetail(course, tree as unknown as ContentTreeRow[], fileUrls());
}

export interface Banner {
  id: string;
  imageUrl: string;
  courseId: string | null;
}

export async function fetchActiveBanners(): Promise<Banner[]> {
  const rows = await run(
    supabase()
      .from('banners')
      .select('id, image_path, course_id')
      .eq('is_active', true)
      .order('position')
      .order('created_at'),
  );
  const urls = fileUrls();
  return rows.map((row) => ({
    id: row.id,
    imageUrl: urls.mediaUrl(row.image_path, IMAGE_WIDTHS.banner),
    courseId: row.course_id,
  }));
}

export interface CourseOption {
  id: string;
  title: string;
}

/** Published course names, for "Which course are you interested in?". */
export async function fetchCourseOptions(): Promise<CourseOption[]> {
  return run(
    supabase().from('courses').select('id, title').eq('is_published', true).order('sort_order'),
  );
}
