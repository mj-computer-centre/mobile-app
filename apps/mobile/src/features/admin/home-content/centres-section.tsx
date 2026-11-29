import { moveItem, toAppError, type Centre } from '@mcc/shared';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useCentres } from '@/features/contact';
import { confirmAction, showMessage } from '@/lib/platform/confirm';
import { AppText, Button, ErrorState, ListGroup, SkeletonRows, spacing } from '@/ui';

import { AdminSection } from '../shared/admin-section';
import { ReorderControls } from '../shared/reorder-controls';
import { CentreSheet } from './centre-sheet';
import { useCentreActions } from './hooks';

/** The centre's branches, as the Contact page lists them: add, change, reorder, remove. */
export function CentresSection() {
  const centres = useCentres();
  const actions = useCentreActions();
  const [editing, setEditing] = useState<Centre | 'new' | null>(null);
  const list = centres.data ?? [];

  const remove = async (centre: Centre) => {
    const ok = await confirmAction({
      title: `Remove ${centre.name}?`,
      message: 'It no longer shows on the Contact page.',
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (ok)
      actions.remove.mutate(centre.id, {
        onError: (error) => showMessage('Could not remove the centre', toAppError(error).message),
      });
  };

  return (
    <AdminSection
      title="Centres"
      description="Each one shows on the Contact page with its address and a Directions key. The first is the main centre."
      bare>
      {centres.isPending ? (
        <SkeletonRows count={3} />
      ) : centres.isError ? (
        <ErrorState error={centres.error} onRetry={() => void centres.refetch()} />
      ) : (
        <View style={styles.block}>
          <ListGroup>
            {list.map((centre, index) => (
              <View key={centre.id} style={styles.row}>
                <View style={styles.text}>
                  <AppText variant="bodyStrong">{centre.name}</AppText>
                  <AppText variant="caption" color="textMuted">
                    {centre.address}
                  </AppText>
                  <AppText variant="caption" color="textMuted">
                    {centre.map_url
                      ? 'Directions: its Google Maps link'
                      : 'Directions: a Maps search for the address'}
                  </AppText>
                </View>
                <View style={styles.controls}>
                  <Button
                    label="Change"
                    icon="pencil-outline"
                    variant="secondary"
                    compact
                    onPress={() => setEditing(centre)}
                  />
                  <ReorderControls
                    itemLabel={centre.name}
                    index={index}
                    count={list.length}
                    disabled={actions.reorder.isPending}
                    onMove={(from, to) =>
                      actions.reorder.mutate(
                        moveItem(list, from, to).map((item) => item.id),
                        {
                          onError: (error) =>
                            showMessage('Could not move the centre', toAppError(error).message),
                        },
                      )
                    }
                    onRemove={() => void remove(centre)}
                  />
                </View>
              </View>
            ))}
          </ListGroup>
          <Button
            label="Add a centre"
            icon="plus"
            variant="secondary"
            onPress={() => setEditing('new')}
          />
        </View>
      )}
      <CentreSheet target={editing} nextPosition={list.length} onClose={() => setEditing(null)} />
    </AdminSection>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.md },
  row: { padding: spacing.lg, gap: spacing.md },
  text: { gap: 2 },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
