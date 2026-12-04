import { errorMessage, type ErrorCode } from '@mcc/shared';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText, Button, IconChip, spacing, useTheme } from '@/ui';

/**
 * What a student sees when they have left a test once too often: the test is over, and it is
 * submitted with the answers they had chosen. The database submits it when it hears of the
 * leave; until the report gets through there is nothing to do here but send it again, which
 * also happens by itself every few seconds. Only when sending cannot work (the attempt is
 * gone, or the student is signed out) is there a way back to the test's page.
 */
export function LeftTestPanel({
  sending,
  failure,
  givenUp,
  onRetry,
  onLeave,
}: {
  sending: boolean;
  /** Why the report of the leave did not arrive, when it did not. */
  failure: ErrorCode | null;
  /** Trying again cannot deliver it. */
  givenUp: boolean;
  onRetry: () => void;
  onLeave: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.panel} accessibilityLiveRegion="polite">
      <IconChip name="exit-run" tone={failure && !sending ? 'danger' : 'warning'} size={56} />
      <AppText variant="title" accessibilityRole="header" style={styles.centre}>
        You left the test
      </AppText>
      <AppText color="textMuted" style={styles.centre}>
        This test does not let you leave it, so it is over. It is being submitted with the answers
        you had chosen.
      </AppText>
      {failure && !sending ? (
        <>
          <AppText color="textMuted" style={styles.centre}>
            {errorMessage(failure)}
            {givenUp
              ? ''
              : ' Keep this screen open: your test is submitted as soon as the connection is back.'}
          </AppText>
          <View style={styles.actions}>
            <Button label="Try sending again" icon="refresh" onPress={onRetry} />
            {givenUp ? (
              <Button label="Back to the test" variant="secondary" onPress={onLeave} />
            ) : null}
          </View>
        </>
      ) : (
        <ActivityIndicator color={colors.primary} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    minHeight: 320,
  },
  centre: { textAlign: 'center', maxWidth: 420 },
  actions: { gap: spacing.md, marginTop: spacing.sm, alignSelf: 'stretch', maxWidth: 360 },
});
