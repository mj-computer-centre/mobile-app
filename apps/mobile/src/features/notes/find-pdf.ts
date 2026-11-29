import { notesIn, type CourseDetail, type PdfLesson } from '@mcc/shared';

/** A PDF anywhere in a course: notes on their own, or the notes attached to a video. */
export function findPdf(course: CourseDetail, lessonId: string): PdfLesson | null {
  return notesIn(course.contents).find((note) => note.pdf.id === lessonId)?.pdf ?? null;
}
