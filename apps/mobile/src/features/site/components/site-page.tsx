import { useIsFocused } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AppText,
  MAX_CONTENT_WIDTH,
  MAX_WIDE_CONTENT_WIDTH,
  Reveal,
  spacing,
  Stage,
  useLayout,
  useTheme,
  type ColorName,
} from '@/ui';

import { SiteFooter } from './site-footer';
import { SiteTopBar, type SitePageName } from './site-top-bar';

/**
 * One band of a public page: a background that runs the full width of the window, with its
 * content held to the page's width. Pages are a stack of these.
 */
export function Section({
  children,
  background,
  width = 'wide',
  arrives = false,
  style,
}: {
  children: ReactNode;
  background?: ColorName;
  width?: 'narrow' | 'wide';
  /** The band's content comes up into view when it is scrolled to. Not for the first band. */
  arrives?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const { isWide } = useLayout();
  const content = (
    <View
      style={[
        styles.section,
        { maxWidth: width === 'wide' ? MAX_WIDE_CONTENT_WIDTH : MAX_CONTENT_WIDTH },
        isWide ? styles.sectionWide : styles.sectionPhone,
        style,
      ]}>
      {children}
    </View>
  );
  return (
    <View style={background ? { backgroundColor: colors[background] } : null}>
      {arrives ? <Reveal whenSeen>{content}</Reveal> : content}
    </View>
  );
}

/**
 * The top of a public page: its name and a line about it, on the stage, so every page opens
 * the way the home page does and the dark top bar runs into it.
 */
export function PageStage({
  title,
  lead,
  width = 'wide',
}: {
  title: string;
  lead?: string;
  width?: 'narrow' | 'wide';
}) {
  const { isWide } = useLayout();
  const inFront = useIsFocused();
  return (
    <Stage paused={!inFront}>
      <View
        style={[
          styles.section,
          styles.pageStage,
          { maxWidth: width === 'wide' ? MAX_WIDE_CONTENT_WIDTH : MAX_CONTENT_WIDTH },
          isWide ? styles.pageStageWide : styles.sectionPhone,
        ]}>
        <AppText variant={isWide ? 'hero' : 'display'} color="onHero" accessibilityRole="header">
          {title}
        </AppText>
        {lead ? (
          <AppText color="onHeroMuted" style={styles.lead}>
            {lead}
          </AppText>
        ) : null}
      </View>
    </Stage>
  );
}

/** The scrolling body of a public page, ending in the website's footer. */
export function SiteBody({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled">
      <View style={styles.grow}>{children}</View>
      <SiteFooter />
    </ScrollView>
  );
}

/**
 * A whole public page for routes outside the tab navigator (a course, the privacy policy): the
 * website's top bar, the page, the footer.
 */
export function SitePage({
  current = null,
  children,
}: {
  current?: SitePageName | null;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.page, { backgroundColor: colors.background }]}>
      <SiteTopBar current={current} topInset={insets.top} />
      <SiteBody>{children}</SiteBody>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  scroll: { flexGrow: 1 },
  grow: { flexGrow: 1 },
  section: { width: '100%', alignSelf: 'center', gap: spacing.xl },
  sectionPhone: { paddingHorizontal: spacing.lg, paddingVertical: spacing.xxl },
  sectionWide: { paddingHorizontal: spacing.xxl, paddingVertical: spacing.xxxl, gap: spacing.xxl },
  pageStage: { gap: spacing.sm },
  pageStageWide: { paddingHorizontal: spacing.xxl, paddingVertical: spacing.xxxl },
  lead: { fontSize: 17, lineHeight: 26, maxWidth: 640 },
});
