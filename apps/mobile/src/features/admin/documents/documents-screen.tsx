import { DRIVE_KIND_NAMES, toAppError, type CentreDocument } from '@mcc/shared';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useCentres } from '@/features/contact';
import { useDocuments } from '@/features/documents';
import { showMessage } from '@/lib/platform/confirm';
import { routes } from '@/lib/routes';
import {
  AppText,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  ListGroup,
  ListRow,
  LoadingState,
  Screen,
  spacing,
  SwitchRow,
} from '@/ui';

import { AdminSection } from '../shared/admin-section';
import { useDocumentActions } from './hooks';

/**
 * The centre's documents, branch by branch: add one from a Google Drive link, show or hide it,
 * open it to change or remove it.
 */
export function DocumentsScreen() {
  const documents = useDocuments();
  const centres = useCentres();
  const { setActive } = useDocumentActions();

  if (!documents.data) {
    return documents.isError ? (
      <ErrorState error={documents.error} onRetry={() => void documents.refetch()} />
    ) : (
      <LoadingState />
    );
  }

  const all = documents.data;
  const branches = centres.data ?? [];
  const known = new Set(branches.map((centre) => centre.id));
  const groups: { key: string; title: string; description: string; items: CentreDocument[] }[] = [
    {
      key: 'every',
      title: 'Every centre',
      description: 'Listed for every student.',
      items: all.filter((document) => document.centreId === null),
    },
    ...branches.map((centre) => ({
      key: centre.id,
      title: centre.name,
      description: 'Listed for students who chose this centre.',
      items: all.filter((document) => document.centreId === centre.id),
    })),
  ].filter((group) => group.key === 'every' || group.items.length > 0);
  // A branch that this screen could not load still has its documents listed somewhere.
  const stray = all.filter(
    (document) => document.centreId !== null && !known.has(document.centreId),
  );
  if (stray.length > 0) {
    groups.push({ key: 'other', title: 'Other centres', description: '', items: stray });
  }

  const toggle = (document: CentreDocument, isActive: boolean) =>
    setActive.mutate(
      { id: document.id, isActive },
      {
        onError: (error) => showMessage('Could not change the document', toAppError(error).message),
      },
    );

  return (
    <Screen
      edges={[]}
      refreshing={documents.isRefetching}
      onRefresh={() => {
        void documents.refetch();
        void centres.refetch();
      }}>
      <AppText color="textMuted">
        A time table, a syllabus, a fee chart: paste its Google Drive link, and students read it
        inside the app. It cannot be downloaded there, and the phone takes no screenshot of it.
      </AppText>
      <Button
        label="Add a document"
        icon="plus"
        onPress={() => router.push(routes.admin.newDocument)}
      />
      {all.length === 0 ? (
        <EmptyState
          icon="file-document-multiple-outline"
          title="No documents yet"
          message="Add the first one with its Google Drive link."
        />
      ) : (
        groups.map((group) => (
          <AdminSection key={group.key} title={group.title} description={group.description} bare>
            {group.items.length === 0 ? (
              <AppText variant="caption" color="textMuted">
                Nothing for every centre yet.
              </AppText>
            ) : (
              <ListGroup>
                {group.items.map((document) => (
                  <View key={document.id}>
                    <ListRow
                      title={document.title}
                      subtitle={
                        document.drive
                          ? DRIVE_KIND_NAMES[document.drive.kind]
                          : 'Needs a newer app to open'
                      }
                      trailing={
                        <Badge
                          label={document.isActive ? 'Showing' : 'Hidden'}
                          tone={document.isActive ? 'success' : 'neutral'}
                        />
                      }
                      onPress={() => router.push(routes.admin.document(document.id))}
                      navigates
                      accessibilityHint="Opens the document to change it"
                    />
                    <View style={styles.switch}>
                      <SwitchRow
                        label="Show to students"
                        value={document.isActive}
                        disabled={setActive.isPending}
                        onValueChange={(isActive) => toggle(document, isActive)}
                      />
                    </View>
                  </View>
                ))}
              </ListGroup>
            )}
          </AdminSection>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  switch: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
});
