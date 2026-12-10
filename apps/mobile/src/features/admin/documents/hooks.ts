import type { DocumentFormValues } from '@mcc/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { documentsKeys } from '@/features/documents';

import { createDocument, deleteDocument, setDocumentActive, updateDocument } from './api';

/**
 * Adding, changing, switching and removing documents. Each change refreshes the list, which is
 * also what Home and the Documents page on this device show.
 */
export function useDocumentActions() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: documentsKeys.all });
  return {
    create: useMutation({ mutationFn: createDocument, onSuccess: refresh }),
    update: useMutation({
      mutationFn: ({ id, values }: { id: string; values: DocumentFormValues }) =>
        updateDocument(id, values),
      onSuccess: refresh,
    }),
    setActive: useMutation({
      mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
        setDocumentActive(id, isActive),
      onSuccess: refresh,
    }),
    remove: useMutation({ mutationFn: deleteDocument, onSuccess: refresh }),
  };
}
