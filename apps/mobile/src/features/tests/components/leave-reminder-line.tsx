import { leaveReminder, SCREEN_MAY_SWITCH_OFF } from '@mcc/shared';
import { StyleSheet, View } from 'react-native';

import { AppText, Icon, spacing } from '@/ui';

/**
 * The rule a watched test keeps in front of the student while they answer. It is quiet while a
 * warning is still to come, and turns to the warning colour when the next leave ends the test.
 * Where the screen cannot be kept on (some browsers), it says so: a screen that switches itself
 * off would be counted as leaving.
 */
export function LeaveReminderLine({
  leavesAllowed,
  leaveCount,
  screenStaysOn,
}: {
  leavesAllowed: number;
  leaveCount: number;
  /** False when the screen cannot be kept on; null while that is not known. */
  screenStaysOn: boolean | null;
}) {
  const color = leaveCount >= leavesAllowed ? 'warning' : 'textMuted';
  return (
    <View style={styles.line}>
      <Icon name="eye-outline" size={16} color={color} />
      <AppText variant="caption" color={color} style={styles.text}>
        {leaveReminder(leavesAllowed, leaveCount)}
        {screenStaysOn === false ? ` ${SCREEN_MAY_SWITCH_OFF}` : ''}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
  text: { flex: 1 },
});
