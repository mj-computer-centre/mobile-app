import { documentFormToRow, type DocumentFormValues } from '@mcc/shared';

import { run, runVoid } from '@/lib/data';
import { supabase } from '@/lib/supabase';

// The centre's documents. Row-level security lets only staff change them; the list itself is
// read with the students' own query (features/documents), which gives staff every document.

/** Adds a document. Returns its id. */
export async function createDocument(values: DocumentFormValues): Promise<string> {
  const row = await run(
    supabase().from('centre_documents').insert(documentFormToRow(values)).select('id').single(),
  );
  return row.id;
}

export async function updateDocument(
  documentId: string,
  values: DocumentFormValues,
): Promise<void> {
  await runVoid(
    supabase().from('centre_documents').update(documentFormToRow(values)).eq('id', documentId),
  );
}

/** Shows a document to students, or hides it, without opening it. */
export async function setDocumentActive(documentId: string, isActive: boolean): Promise<void> {
  await runVoid(
    supabase().from('centre_documents').update({ is_active: isActive }).eq('id', documentId),
  );
}

export async function deleteDocument(documentId: string): Promise<void> {
  await runVoid(supabase().from('centre_documents').delete().eq('id', documentId));
}
