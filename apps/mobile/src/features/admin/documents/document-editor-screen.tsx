import {
  documentToForm,
  EMPTY_DOCUMENT_FORM,
  toAppError,
  type DocumentFormValues,
} from '@mcc/shared';
import { router } from 'expo-router';
import { Platform } from 'react-native';

import { useCentres } from '@/features/contact';
import { useDocuments } from '@/features/documents';
import { confirmAction, showMessage } from '@/lib/platform/confirm';
import { routes } from '@/lib/routes';
import { AppText, Button, Card, EmptyState, ErrorState, LoadingState, Notice, Screen } from '@/ui';

import { DocumentForm } from './components/document-form';
import { useDocumentActions } from './hooks';

/**
 * Back to the list this page was opened from. A page opened by its address (a refreshed
 * browser tab) has nothing to go back to, and goes to the list instead.
 */
function backToList(): void {
  if (router.canGoBack()) router.back();
  else router.replace(routes.admin.documents);
}

/** A document, new or saved. */
export function DocumentEditorScreen({ documentId }: { documentId?: string | undefined }) {
  return documentId ? <SavedDocument documentId={documentId} /> : <NewDocument />;
}

function NewDocument() {
  const centres = useCentres();
  const { create } = useDocumentActions();
  return (
    <Screen edges={[]}>
      <AppText color="textMuted">
        Students read it inside the app. It is listed on their Home as soon as you save it.
      </AppText>
      <Card>
        <DocumentForm
          initialValues={EMPTY_DOCUMENT_FORM}
          centres={centres.data ?? []}
          submitLabel="Add the document"
          saving={create.isPending}
          error={create.error}
          onSubmit={(values) => create.mutate(values, { onSuccess: backToList })}
        />
      </Card>
    </Screen>
  );
}

function SavedDocument({ documentId }: { documentId: string }) {
  const documents = useDocuments();
  const centres = useCentres();
  const { update, remove } = useDocumentActions();

  // The list is asked for again whenever the app comes back to the front. If that fails on a
  // poor connection, what is here stays, and so does a change being typed.
  if (!documents.data) {
    return documents.isError ? (
      <ErrorState error={documents.error} onRetry={() => void documents.refetch()} />
    ) : (
      <LoadingState />
    );
  }
  const document = documents.data.find((item) => item.id === documentId);
  if (!document) {
    // Deleted from this page a moment ago: the list has lost it and the page is about to close.
    if (!remove.isIdle) return <LoadingState />;
    return (
      <EmptyState
        icon="file-remove-outline"
        title="This document is no longer here"
        message="It may have been deleted from another phone or browser."
        action={{
          label: 'Back to Documents',
          onPress: () => router.replace(routes.admin.documents),
        }}
      />
    );
  }

  const save = (values: DocumentFormValues) =>
    update.mutate({ id: documentId, values }, { onSuccess: backToList });
  const confirmDelete = async () => {
    const ok = await confirmAction({
      title: 'Remove this document?',
      message: `“${document.title}” is taken off students’ phones. The file stays in your Google Drive.`,
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (!ok) return;
    remove.mutate(documentId, {
      onSuccess: backToList,
      onError: (error) => showMessage('Could not remove the document', toAppError(error).message),
    });
  };

  return (
    <Screen edges={[]}>
      {document.drive ? (
        <>
          <Button
            label={Platform.OS === 'web' ? 'Open as a student would' : 'Read it as students do'}
            icon="eye-outline"
            variant="secondary"
            onPress={() => router.push(routes.document(documentId))}
          />
          <Card>
            <DocumentForm
              // A document changed elsewhere opens with what is saved now.
              key={JSON.stringify(document)}
              initialValues={documentToForm(document)}
              centres={centres.data ?? []}
              submitLabel="Save changes"
              saving={update.isPending}
              error={update.error}
              disableUntilChanged
              onSubmit={save}
            />
          </Card>
        </>
      ) : (
        // Saving from here would write a kind of link this version can read over the one it
        // could not.
        <Notice tone="warning" title="Added with a newer version of the app">
          This version cannot open this document, so it cannot change it. Update the app, or change
          it on the website. You can still hide it in the list, or remove it here.
        </Notice>
      )}
      <Button
        label="Remove document"
        icon="delete-outline"
        variant="danger"
        loading={remove.isPending}
        onPress={() => void confirmDelete()}
      />
    </Screen>
  );
}
