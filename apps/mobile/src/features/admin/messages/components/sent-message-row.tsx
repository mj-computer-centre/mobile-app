import { formatDateTime, pushSummary, type SentMessage } from '@mcc/shared';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, IconButton, IconChip, spacing } from '@/ui';

/**
 * A message that was sent: when, what it said, and what reached the phones. A message the
 * phones were not told of can be sent to them again (once Firebase is set up); any message can
 * be taken out of the app.
 */
export function SentMessageRow({
  message,
  pushing,
  onPush,
  onDelete,
}: {
  message: SentMessage;
  pushing: boolean;
  onPush: () => void;
  onDelete: () => void;
}) {
  const summary = pushSummary(message);
  return (
    <View style={styles.row}>
      <IconChip name="bullhorn-outline" tone="accent" />
      <View style={styles.text}>
        <AppText variant="bodyStrong">{message.title}</AppText>
        {message.body ? (
          <AppText variant="caption" color="textMuted" numberOfLines={3}>
            {message.body}
          </AppText>
        ) : null}
        <AppText variant="caption" color="textFaint">
          {formatDateTime(message.createdAt)}
        </AppText>
        <AppText
          variant="caption"
          color={
            summary.tone === 'success'
              ? 'success'
              : summary.tone === 'warning'
                ? 'warning'
                : 'textMuted'
          }>
          {summary.text}
        </AppText>
        {message.pushedAt === null ? (
          <Button
            label="Send to phones"
            icon="cellphone-message"
            variant="secondary"
            compact
            loading={pushing}
            onPress={onPush}
            style={styles.push}
          />
        ) : null}
      </View>
      <IconButton icon="delete-outline" label={`Delete ${message.title}`} onPress={onDelete} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  text: { flex: 1, gap: 2, minWidth: 0 },
  push: { alignSelf: 'flex-start', marginTop: spacing.sm },
});
