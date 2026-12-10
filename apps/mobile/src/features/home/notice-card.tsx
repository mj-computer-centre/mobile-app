import { noticeButtonLabel, type HomeNotice, type NoticeKind } from '@mcc/shared';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Icon, PulseDot, radius, spacing, useTheme, type IconName } from '@/ui';

const ICONS: Record<NoticeKind, IconName> = {
  info: 'bullhorn-outline',
  class: 'human-male-board',
  important: 'alert-decagram-outline',
  update: 'cellphone-arrow-down',
};

/**
 * One of the centre's notices, as a slip of glass on the stage beside the greeting: what it is
 * about, a few lines, and its one button when it has one. An important notice is the only one
 * that is lit: a marigold mark and a small live light. It is drawn for a dark stage, so it sits
 * inside one.
 */
export function NoticeCard({
  notice,
  onOpen,
}: {
  notice: HomeNotice;
  /** Opens what the notice's button points at; leave out to show the notice without a button. */
  onOpen?: (() => void) | undefined;
}) {
  const { colors } = useTheme();
  const important = notice.kind === 'important';
  const label = onOpen ? noticeButtonLabel(notice) : null;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.heroRaised,
          borderColor: important ? colors.accent : colors.heroEdge,
        },
      ]}>
      <View
        style={[styles.mark, { backgroundColor: important ? colors.accent : colors.onHeroSubtle }]}>
        <Icon name={ICONS[notice.kind]} size={20} color={important ? 'onAccent' : 'onHero'} />
      </View>
      <View style={styles.text}>
        <View style={styles.heading}>
          {important ? <PulseDot color="accent" /> : null}
          <AppText
            variant="subheading"
            color="onHero"
            accessibilityRole="header"
            style={styles.grow}>
            {notice.title}
          </AppText>
        </View>
        {notice.body ? <AppText color="onHeroMuted">{notice.body}</AppText> : null}
        {label && onOpen ? (
          <Button
            label={label}
            variant="secondary"
            compact
            iconAfter={notice.link.kind === 'course' ? 'arrow-right' : 'open-in-new'}
            onPress={onOpen}
            style={styles.button}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
    paddingRight: spacing.lg,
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
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  grow: { flex: 1 },
  button: { alignSelf: 'flex-start', marginTop: spacing.xs },
});
