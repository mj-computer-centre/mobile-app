import { z } from 'zod';

import { DRIVE_LINK_PROBLEMS, driveManageUrl, readDriveLink } from '../documents/drive';
import type { CentreDocument } from '../documents/documents';
import type { TableInsert } from '../db';

/** The form the centre fills in to add a document: a name, the Drive link, the branch. */
export const documentFormSchema = z.object({
  title: z.string().trim().min(1, 'Give the document a name').max(120, 'Keep it under 120 letters'),
  link: z
    .string()
    .trim()
    .max(500, 'This link is too long')
    .superRefine((value, context) => {
      const read = readDriveLink(value);
      if (typeof read === 'string')
        context.addIssue({ code: 'custom', message: DRIVE_LINK_PROBLEMS[read] });
    }),
  /** The branch it is for; null for every branch. */
  centreId: z.string().uuid().nullable(),
  isActive: z.boolean(),
});

export type DocumentFormValues = z.infer<typeof documentFormSchema>;

export const EMPTY_DOCUMENT_FORM: DocumentFormValues = {
  title: '',
  link: '',
  centreId: null,
  isActive: true,
};

/** What is written to the database: the kind and id read from the link, never the link. */
export function documentFormToRow(
  values: DocumentFormValues,
): Pick<
  TableInsert<'centre_documents'>,
  'title' | 'centre_id' | 'drive_kind' | 'drive_id' | 'is_active'
> {
  const link = readDriveLink(values.link);
  if (typeof link === 'string') throw new Error(DRIVE_LINK_PROBLEMS[link]);
  return {
    title: values.title.trim(),
    centre_id: values.centreId,
    drive_kind: link.kind,
    drive_id: link.id,
    is_active: values.isActive,
  };
}

/** A saved document back in the form; the link shown is Drive's own page for it. */
export function documentToForm(document: CentreDocument): DocumentFormValues {
  return {
    title: document.title,
    link: document.drive ? driveManageUrl(document.drive) : '',
    centreId: document.centreId,
    isActive: document.isActive,
  };
}
