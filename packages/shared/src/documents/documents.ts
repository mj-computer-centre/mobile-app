/**
 * The centre's documents: a time table, a syllabus, a fee chart. Each is a Google Drive item,
 * for one branch or for every branch.
 */
import type { TableRow } from '../db';
import { DRIVE_ID, DRIVE_KINDS, type DriveKind, type DriveLink } from './drive';

export interface CentreDocument {
  id: string;
  title: string;
  /** The branch it is for; null for every branch. */
  centreId: string | null;
  /** What the reader opens; null when a newer app saved a kind this one does not know. */
  drive: DriveLink | null;
  isActive: boolean;
  createdAt: string;
}

export type CentreDocumentRow = Pick<
  TableRow<'centre_documents'>,
  'id' | 'title' | 'centre_id' | 'drive_kind' | 'drive_id' | 'is_active' | 'created_at'
>;

export const CENTRE_DOCUMENT_FIELDS =
  'id, title, centre_id, drive_kind, drive_id, is_active, created_at';

export function toCentreDocument(row: CentreDocumentRow): CentreDocument {
  const known = (DRIVE_KINDS as readonly string[]).includes(row.drive_kind);
  return {
    id: row.id,
    title: row.title,
    centreId: row.centre_id,
    drive:
      known && DRIVE_ID.test(row.drive_id)
        ? { kind: row.drive_kind as DriveKind, id: row.drive_id }
        : null,
    isActive: row.is_active,
    createdAt: row.created_at,
  };
}

/**
 * The documents for a student of this branch: the ones for every branch, then the branch's
 * own, newest first in each. With no branch chosen, only the ones for every branch.
 * Documents that are switched off (staff are given them too) are left out.
 */
export function documentsFor(
  documents: readonly CentreDocument[],
  centreId: string | null,
): CentreDocument[] {
  const shown = documents.filter(
    (document) =>
      document.isActive && (document.centreId === null || document.centreId === centreId),
  );
  const newestFirst = (a: CentreDocument, b: CentreDocument) =>
    b.createdAt.localeCompare(a.createdAt);
  return [
    ...shown.filter((document) => document.centreId === null).sort(newestFirst),
    ...shown.filter((document) => document.centreId !== null).sort(newestFirst),
  ];
}

/** Whether any document is for one branch only: then a student is asked which branch is theirs. */
export function hasBranchDocuments(documents: readonly CentreDocument[]): boolean {
  return documents.some((document) => document.isActive && document.centreId !== null);
}

/**
 * The branch whose documents a student is shown: the one they chose, if the centre still has
 * it; the only branch, when there is just one (nothing to choose); otherwise none yet.
 */
export function branchInEffect(
  centres: readonly { id: string }[],
  chosenId: string | null,
): string | null {
  if (chosenId !== null && centres.some((centre) => centre.id === chosenId)) return chosenId;
  return centres.length === 1 ? (centres[0]?.id ?? null) : null;
}

/** "Makhdumpur Centre" → "Makhdumpur": a branch's name short enough for a key. */
export function shortCentreName(name: string): string {
  const short = name.replace(/\s+centre$/i, '').trim();
  return short === '' ? name : short;
}
