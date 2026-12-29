import {
  countContent,
  describeCounts,
  videoList,
  type ContainerNode,
  type LessonProgress,
  type LiveMark,
} from '@mcc/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { routes } from '@/lib/routes';
import {
  AppText,
  Divider,
  Icon,
  IconButton,
  IconChip,
  radius,
  spacing,
  useTheme,
  useTint,
} from '@/ui';

import { contentRows } from './content-rows';
import { containerIcon, containerKind } from './node-look';

/**
 * A course, unit, lesson or chapter as a panel that opens in place to show its videos on single
 * lines, and the smaller groups inside it as rows that open their own page. Its notes and tests
 * are not listed here: the button on the right opens its page, with its Notes and Tests tabs.
 *
 * The colour the centre gave it fills its heading: closed, the whole panel is that colour; open,
 * what it holds stays on the plain surface, where thumbnails and badges read best.
 */
export function ContainerPanel({
  courseId,
  node,
  open,
  progress,
  live,
}: {
  courseId: string;
  node: ContainerNode;
  open: boolean;
  progress?: ReadonlyMap<string, LessonProgress> | undefined;
  live?: ReadonlyMap<string, LiveMark> | undefined;
}) {
  const { colors } = useTheme();
  const tint = useTint(node.color);
  const titleInk = useTint(node.textColor)?.ink;
  const [expanded, setExpanded] = useState(open);
  const summary = describeCounts(countContent(node.children)) || 'Lessons coming soon';
  const rows = videoList(node.children);

  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: colors.surface, borderColor: tint?.line ?? colors.border },
      ]}>
      <View style={[styles.header, tint ? { backgroundColor: tint.soft } : null]}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          accessibilityLabel={`${node.label}, ${summary}`}
          accessibilityHint={expanded ? 'Hides what it holds' : 'Shows what it holds'}
          onPress={() => setExpanded((value) => !value)}
          android_ripple={{ color: tint?.line ?? colors.surfaceMuted }}
          style={styles.toggle}>
          <IconChip name={containerIcon(node)} size={36} tint={tint} />
          <View style={styles.headerText}>
            <AppText variant="subheading" style={titleInk ? { color: titleInk } : undefined}>
              {node.label}
            </AppText>
            <AppText variant="caption" color="textMuted">
              {summary}
            </AppText>
          </View>
          <Icon name={expanded ? 'chevron-up' : 'chevron-down'} color="textMuted" />
        </Pressable>
        <IconButton
          icon="arrow-top-right"
          label={`Open ${containerKind(node).toLowerCase()} page: ${node.title}`}
          onPress={() => router.push(routes.coursePart(courseId, node.key))}
        />
      </View>
      {expanded ? (
        rows.length === 0 ? (
          <>
            <Divider inset={0} />
            <AppText variant="caption" color="textMuted" style={styles.empty}>
              {node.children.length === 0
                ? 'The centre has not added anything here yet.'
                : `No videos here. Open its page for its ${containerHolds(node)}.`}
            </AppText>
          </>
        ) : (
          contentRows(rows, { courseId, parentKey: node.key, progress, live }).map((row, index) => (
            <View key={rows[index]?.key ?? index}>
              <Divider inset={0} />
              {row}
            </View>
          ))
        )
      ) : null}
    </View>
  );
}

/** "notes and tests", for a part of a course that holds no video. */
function containerHolds(node: ContainerNode): string {
  const { notes, tests } = countContent(node.children);
  if (notes > 0 && tests > 0) return 'notes and tests';
  return tests > 0 ? 'tests' : 'notes';
}

const styles = StyleSheet.create({
  panel: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', paddingRight: spacing.xs },
  toggle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    paddingRight: spacing.sm,
    gap: spacing.md,
    minHeight: 64,
  },
  headerText: { flex: 1, gap: 2 },
  empty: { padding: spacing.lg },
});
