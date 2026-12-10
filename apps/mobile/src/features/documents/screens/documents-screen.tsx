import { branchInEffect, documentsFor, hasBranchDocuments } from '@mcc/shared';
import { router } from 'expo-router';

import { useCentres } from '@/features/contact';
import { useMyCentre } from '@/lib/my-centre';
import { routes } from '@/lib/routes';
import { AppText, EmptyState, ErrorState, ListGroup, LoadingState, Notice, Screen } from '@/ui';

import { CentreChoice } from '../components/centre-choice';
import { DocumentRow } from '../components/document-row';
import { useDocuments } from '../hooks';

/**
 * Every document for the student's branch: those for every branch first, then the branch's own.
 * The branch is chosen here (or on Home) and can be changed here at any time.
 */
export function DocumentsScreen() {
  const documents = useDocuments();
  const centres = useCentres();
  const myCentre = useMyCentre();

  if (documents.data === undefined) {
    return documents.isError ? (
      <ErrorState error={documents.error} onRetry={() => void documents.refetch()} />
    ) : (
      <LoadingState />
    );
  }

  const branches = centres.data ?? [];
  const chosen = branchInEffect(branches, myCentre);
  const mine = documentsFor(documents.data, chosen);
  const byBranch = branches.length > 1 && hasBranchDocuments(documents.data);
  const names = new Map(branches.map((centre) => [centre.id, centre.name]));

  return (
    <Screen
      refreshing={documents.isRefetching}
      onRefresh={() => {
        void documents.refetch();
        void centres.refetch();
      }}>
      <AppText color="textMuted">
        Time tables, syllabuses and other papers from the centre. They open here, inside the app, to
        read.
      </AppText>
      {byBranch ? <CentreChoice centres={branches} chosen={chosen} /> : null}
      {byBranch && chosen === null ? (
        <Notice tone="primary">
          Choose your centre to see its documents too. Only this phone remembers the choice.
        </Notice>
      ) : null}
      {mine.length === 0 ? (
        <EmptyState
          icon="file-document-multiple-outline"
          title="No documents yet"
          message={
            byBranch && chosen === null
              ? 'Choose your centre above to see its documents.'
              : 'When the centre adds a document for you, it will appear here.'
          }
        />
      ) : (
        <ListGroup>
          {mine.map((document) => (
            <DocumentRow
              key={document.id}
              document={document}
              centreName={document.centreId ? names.get(document.centreId) : undefined}
              onPress={() => router.push(routes.document(document.id))}
            />
          ))}
        </ListGroup>
      )}
    </Screen>
  );
}
