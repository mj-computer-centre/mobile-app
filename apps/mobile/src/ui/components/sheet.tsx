import { useRef, type ComponentRef, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardOverlap } from '../keyboard';
import { radius, shadows, spacing, useLayout, useTheme } from '../theme';
import { AppText } from './app-text';
import { Button } from './button';

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  description?: string | undefined;
  children: ReactNode;
  /** Fills most of the screen, for sheets that hold a list. */
  tall?: boolean;
  /** Label of the button that closes the sheet without doing anything. */
  closeLabel?: string;
}

/**
 * A panel over the page for one small job: choosing from a list, renaming, picking a date. It
 * rises from the bottom on a phone and sits in the middle of a wide screen. Tapping outside,
 * the Close button and Android's back button all dismiss it.
 *
 * When the keyboard opens, the panel stands on top of it. A panel is never taller than the room
 * there is: what does not fit scrolls under the title, so the field being typed in and the
 * button that saves it can always be reached. A `tall` sheet lays out its own list instead.
 */
export function Sheet({
  visible,
  onClose,
  title,
  description,
  children,
  tall = false,
  closeLabel = 'Close',
}: SheetProps) {
  const { colors, dark } = useTheme();
  const { isWide } = useLayout();
  const insets = useSafeAreaInsets();
  const root = useRef<ComponentRef<typeof View>>(null);
  const keyboard = useKeyboardOverlap(root);
  // Above the keyboard there is no navigation bar to stay clear of.
  const below = (keyboard > 0 ? 0 : insets.bottom) + spacing.lg;

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType={isWide ? 'fade' : 'slide'}
      onRequestClose={onClose}>
      <View
        ref={root}
        collapsable={false}
        style={[
          styles.root,
          // On a phone the panel may grow up to the status bar, and no further.
          isWide ? styles.rootWide : [styles.rootPhone, { paddingTop: insets.top + spacing.sm }],
          keyboard > 0 && { paddingBottom: keyboard },
        ]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.panel,
            isWide ? styles.panelWide : styles.panelPhone,
            tall && (isWide ? styles.tallWide : styles.tallPhone),
            // What scrolls keeps its last gap inside the scroll, where a key's edge and glow show.
            { backgroundColor: colors.background, paddingBottom: tall ? below : 0 },
            !dark && shadows.raised,
          ]}>
          {isWide ? null : <View style={[styles.handle, { backgroundColor: colors.border }]} />}
          <View style={styles.header}>
            <View style={styles.titles}>
              <AppText variant="heading" accessibilityRole="header">
                {title}
              </AppText>
              {description ? (
                <AppText variant="caption" color="textMuted">
                  {description}
                </AppText>
              ) : null}
            </View>
            <Button label={closeLabel} variant="ghost" compact onPress={onClose} />
          </View>
          {tall ? (
            <View style={[styles.body, styles.grow]}>{children}</View>
          ) : (
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={[styles.body, { paddingBottom: below }]}
              keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  rootPhone: { justifyContent: 'flex-end' },
  rootWide: { justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
  panel: { paddingTop: spacing.sm, maxHeight: '100%' },
  panelPhone: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
  panelWide: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '92%',
    borderRadius: radius.xl,
    paddingTop: spacing.md,
  },
  tallPhone: { height: '88%' },
  tallWide: { height: '80%' },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: radius.pill,
    marginBottom: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    paddingVertical: spacing.sm,
  },
  titles: { flex: 1, gap: 2 },
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.md },
  grow: { flex: 1 },
  // As tall as what it holds, until the panel has no more room; then it scrolls.
  scroll: { flexGrow: 0 },
});
