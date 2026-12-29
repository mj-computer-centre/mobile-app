import { branchInEffect, documentsFor, hasBranchDocuments } from '@mcc/shared';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useCentres } from '@/features/contact';
import { useMyCentre } from '@/lib/my-centre';
import { routes } from '@/lib/routes';
import { ListGroup, SectionHeader, spacing } from '@/ui';

import { useDocuments } from '../hooks';
import { CentreChoice } from './centre-choice';
import { DocumentRow } from './document-row';

/** How many documents the Courses tab lists before "See all". */
const SHOWN = 3;

/**
 * "Documents" at the foot of the Courses tab: the newest few for the student's branch, and the
 * way to the rest. Nothing at all while the centre has added none. A student who has not said
 * which branch is theirs is asked here, once, when some documents are for one branch only.
 * (It was on Home until Home kept to what is happening now, 29 December 2026.)
 */
export function CentreDocuments() {
  const documents = useDocuments();
  const centres = useCentres();
  const myCentre = useMyCentre();
  const all = documents.data ?? [];
  if (!all.some((document) => document.isActive)) return null;

  const branches = centres.data ?? [];
  const chosen = branchInEffect(branches, myCentre);
  const mine = documentsFor(all, chosen);
  // Asked only when there is something to choose between (the branches have loaded, and there
  // is more than one).
  const mustChoose = chosen === null && branches.length > 1 && hasBranchDocuments(all);
  const names = new Map(branches.map((centre) => [centre.id, centre.name]));

  return (
    <View style={styles.section}>
      <SectionHeader
        title="Documents"
        description={
          mustChoose ? 'Choose your centre to see its documents.' : 'From the centre, to read here.'
        }
        action={
          mine.length > SHOWN || !mustChoose
            ? { label: 'See all', onPress: () => router.push(routes.documents) }
            : undefined
        }
      />
      {mustChoose ? (
        <CentreChoice centres={branches} chosen={null} label="Which centre is yours?" />
      ) : null}
      {mine.length > 0 ? (
        <ListGroup>
          {mine.slice(0, SHOWN).map((document) => (
            <DocumentRow
              key={document.id}
              document={document}
              centreName={document.centreId ? names.get(document.centreId) : undefined}
              onPress={() => router.push(routes.document(document.id))}
            />
          ))}
        </ListGroup>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
});
