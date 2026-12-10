import { COMMENT_RULES, COMMENT_RULES_NOTE } from '@mcc/shared';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Icon, Sheet, spacing } from '@/ui';

/**
 * The comment rules, shown before a student's first comment. "I agree" is saved by the
 * database, so it is asked once, on whichever phone or browser they comment from first.
 */
export function CommentRulesSheet({
  visible,
  agreeing,
  onAgree,
  onClose,
}: {
  visible: boolean;
  agreeing: boolean;
  onAgree: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Before your first comment"
      description="Everyone who comments agrees to these rules."
      closeLabel="Cancel">
      {/* On a small phone the rules scroll with the sheet, and the button after them. */}
      <View style={styles.content}>
        {COMMENT_RULES.map((rule) => (
          <View key={rule} style={styles.rule}>
            <Icon name="check-circle-outline" size={20} color="primary" />
            <AppText style={styles.grow}>{rule}</AppText>
          </View>
        ))}
        <AppText variant="caption" color="textMuted">
          {COMMENT_RULES_NOTE}
        </AppText>
      </View>
      <Button label="I agree, post my comment" icon="check" loading={agreeing} onPress={onAgree} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, paddingBottom: spacing.sm },
  rule: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  grow: { flex: 1 },
});
