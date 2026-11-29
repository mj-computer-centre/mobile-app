import { centreDirectionsUrl, type Centre } from '@mcc/shared';
import { Linking, StyleSheet, View } from 'react-native';

import { AppText, Button, IconChip, ListGroup, spacing } from '@/ui';

/**
 * The centre's branches on one surface: each with its name, full address and a Directions key,
 * which opens Maps (only when pressed, like Call and WhatsApp).
 */
export function CentreList({ centres }: { centres: readonly Centre[] }) {
  if (centres.length === 0) return null;
  return (
    <ListGroup>
      {centres.map((centre) => (
        <View key={centre.id} style={styles.row}>
          <IconChip name="map-marker-outline" size={40} />
          <View style={styles.text}>
            <AppText variant="bodyStrong">{centre.name}</AppText>
            <AppText color="textMuted" selectable>
              {centre.address}
            </AppText>
            <View style={styles.action}>
              <Button
                label="Directions"
                icon="directions"
                variant="secondary"
                compact
                accessibilityHint={`Opens ${centre.name} in Maps`}
                onPress={() => void Linking.openURL(centreDirectionsUrl(centre))}
              />
            </View>
          </View>
        </View>
      ))}
    </ListGroup>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md, padding: spacing.lg, alignItems: 'flex-start' },
  text: { flex: 1, gap: spacing.xs },
  action: { flexDirection: 'row', marginTop: spacing.sm },
});
