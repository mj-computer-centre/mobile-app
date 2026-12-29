import { formatAgo, messagesForHome, type CentreMessage } from '@mcc/shared';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View, type PressableStateCallbackType } from 'react-native';

import { routes } from '@/lib/routes';
import { AppText, Icon, radius, Reveal, spacing, useTheme } from '@/ui';

import { useCentreMessages } from '../hooks';

type RowState = PressableStateCallbackType & { hovered?: boolean };

/**
 * The centre's newest messages on Home, on the stage beside its notices: what was sent to
 * everyone in the last few days. Nothing while there are none. A message comes down from Home
 * by itself after a few days (it stays in the bell); a notice stays until the centre takes it
 * down. Pressing one opens it, which reads it.
 */
export function HomeMessages({ now }: { now: number }) {
  const messages = useCentreMessages();
  const shown = messagesForHome(messages.data ?? [], now);
  if (shown.length === 0) return null;
  return (
    <View style={styles.list}>
      {shown.map((message, index) => (
        <Reveal key={message.id} index={index}>
          <MessageSlip message={message} now={now} />
        </Reveal>
      ))}
    </View>
  );
}

function MessageSlip({ message, now }: { message: CentreMessage; now: number }) {
  const { colors } = useTheme();
  const unread = !message.isRead;
  const ago = formatAgo(message.createdAt, now);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${unread ? 'New message' : 'Message'} from the centre: ${message.title}. ${ago}`}
      accessibilityHint="Opens the message"
      onPress={() => router.push(routes.message(message.id))}
      style={(state: RowState) => [
        styles.card,
        {
          backgroundColor: colors.heroRaised,
          borderColor: unread ? colors.accent : colors.heroEdge,
        },
        (state.pressed || state.hovered) && { backgroundColor: colors.onHeroSubtle },
      ]}>
      <View
        style={[styles.mark, { backgroundColor: unread ? colors.accent : colors.onHeroSubtle }]}>
        <Icon name="message-text-outline" size={20} color={unread ? 'onAccent' : 'onHero'} />
      </View>
      <View style={styles.text}>
        <AppText variant="tag" color="onHeroMuted">
          {unread ? `New message · ${ago}` : `Message · ${ago}`}
        </AppText>
        <AppText variant="subheading" color="onHero">
          {message.title}
        </AppText>
        {message.body ? (
          <AppText color="onHeroMuted" numberOfLines={3}>
            {message.body}
          </AppText>
        ) : null}
      </View>
      <Icon name="chevron-right" color="onHeroMuted" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
    paddingRight: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  mark: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: spacing.xs, minWidth: 0 },
});
