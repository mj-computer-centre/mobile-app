import { CENTRE_DOCUMENT_FIELDS, toCentreDocument, type CentreDocument } from '@mcc/shared';

import { run } from '@/lib/data';
import { supabase } from '@/lib/supabase';

/**
 * The centre's documents, newest first. Row-level security leaves out what is switched off for
 * a student; staff get every one (the admin's list reads the same rows).
 */
export async function fetchDocuments(): Promise<CentreDocument[]> {
  const rows = await run(
    supabase()
      .from('centre_documents')
      .select(CENTRE_DOCUMENT_FIELDS)
      .order('created_at', { ascending: false }),
  );
  return rows.map(toCentreDocument);
}
