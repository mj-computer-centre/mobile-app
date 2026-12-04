import { formatTimeTaken, leaveFlags, type LeaveFlagKind, type TestResult } from '@mcc/shared';
import { Pressable, StyleSheet, View, type PressableStateCallbackType } from 'react-native';

import { AppText, Avatar, Badge, Icon, spacing, useTheme, type IconName, type Tone } from '@/ui';

type RowState = PressableStateCallbackType & { hovered?: boolean };

// How loud each mark about leaving is: a test that was submitted for it is the one to notice.
const FLAG_LOOKS: Record<LeaveFlagKind, { tone: Tone; icon: IconName }> = {
  ended: { tone: 'danger', icon: 'exit-run' },
  left: { tone: 'warning', icon: 'exit-run' },
  not_watched: { tone: 'neutral', icon: 'eye-off-outline' },
  left_in_another_attempt: { tone: 'neutral', icon: 'exit-run' },
};

/** The name to show for a student who took a test. */
export function resultName(result: Pick<TestResult, 'fullName' | 'email'>): string {
  return result.fullName || result.email || 'Unnamed student';
}

/**
 * One student in a test's results: their place, name, how they did, and their score. A student
 * who left a test that counts leaving is marked. Pressing the row opens their answers.
 */
export function ResultRow({
  result,
  place,
  questionCount,
  totalMarks,
  onPress,
}: {
  result: TestResult;
  /** Their place in the full list, best score first, counted from 1. */
  place: number;
  questionCount: number;
  totalMarks: number;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const name = resultName(result);
  const detail = `${result.correctCount} of ${questionCount} correct · ${formatTimeTaken(result.timeTakenSeconds)}${
    result.attemptCount > 1 ? ` · best of ${result.attemptCount} attempts` : ''
  }`;
  const flags = leaveFlags(result);
  const marks = [
    result.isFinished ? '' : 'Still taking it',
    result.isLate ? 'Taken late' : '',
    ...flags.map((flag) => flag.label),
  ].filter(Boolean);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Place ${place}. ${name}. ${result.score} out of ${totalMarks}. ${detail}${marks.length > 0 ? `. ${marks.join('. ')}` : ''}`}
      accessibilityHint="Opens this student’s answers"
      onPress={onPress}
      android_ripple={{ color: colors.surfaceMuted }}
      style={(state: RowState) => [
        styles.row,
        (state.pressed || state.hovered) && { backgroundColor: colors.surfaceMuted },
      ]}>
      <AppText variant="label" color="textMuted" style={styles.place}>
        {place}
      </AppText>
      <Avatar name={name} size={40} />
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {name}
        </AppText>
        <AppText variant="caption" color="textMuted" numberOfLines={1}>
          {detail}
        </AppText>
        {marks.length > 0 ? (
          <View style={styles.badges}>
            {result.isFinished ? null : (
              <Badge label="Still taking it" tone="warning" icon="timer-sand" />
            )}
            {result.isLate ? <Badge label="Taken late" tone="accent" icon="history" /> : null}
            {flags.map((flag) => (
              <Badge key={flag.kind} label={flag.label} {...FLAG_LOOKS[flag.kind]} />
            ))}
          </View>
        ) : null}
      </View>
      <View style={styles.score}>
        <AppText variant="subheading">{result.score}</AppText>
        <AppText variant="caption" color="textMuted">
          / {totalMarks}
        </AppText>
      </View>
      <Icon name="chevron-right" color="textFaint" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    paddingVertical: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.md,
  },
  // Wide enough for three digits, so names line up down the list.
  place: { minWidth: 26, textAlign: 'right', fontVariant: ['tabular-nums'] },
  text: { flex: 1, gap: 2, minWidth: 0 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs / 2 },
  score: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xs },
});
