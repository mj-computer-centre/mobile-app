import { Stack } from 'expo-router';

import { EmptyState, ErrorState, LoadingState, Screen } from '@/ui';

import { DocumentReader } from '../document-reader';
import { useDocuments } from '../hooks';

/** One document, filling the screen, to read. */
export function DocumentScreen({ documentId }: { documentId: string }) {
  const documents = useDocuments();
  if (documents.data === undefined) {
    return documents.isError ? (
      <ErrorState error={documents.error} onRetry={() => void documents.refetch()} />
    ) : (
      <LoadingState />
    );
  }
  const document = documents.data.find((item) => item.id === documentId);
  if (!document) {
    return (
      <EmptyState
        icon="file-remove-outline"
        title="This document is no longer here"
        message="The centre may have replaced or removed it."
      />
    );
  }
  if (!document.drive) {
    return (
      <EmptyState
        icon="cellphone-arrow-down"
        title="Update the app to read this"
        message="This document was added in a way this version of the app cannot open."
      />
    );
  }
  return (
    <Screen scroll={false} padded={false} edges={['bottom']}>
      <Stack.Screen options={{ title: document.title }} />
      <DocumentReader link={document.drive} title={document.title} />
    </Screen>
  );
}
