import { countContent, describeCounts, type ContainerNode, type LessonProgress } from '@mcc/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { routes } from '@/lib/routes';
import { AppText, Divider, Icon, IconButton, IconChip, radius, spacing, useTheme } from '@/ui';

import { contentRows } from './content-rows';
import { containerIcon, containerKind } from './node-look';
import type { TestLookup } from './use-test-lookup';

/**
 * A course, unit, lesson or chapter as a panel that opens in place to show what it holds: its
 * videos and notes on single lines, its tests, and the smaller groups inside it as rows that open
 * their own page. The button on the right opens its page, with its notes and tests tabs.
 */
export function ContainerPanel({
  courseId,
  node,
  open,
  tests,
  progress,
}: {
  courseId: string;
  node: ContainerNode;
  open: boolean;
  tests: TestLookup;
  progress?: ReadonlyMap<string, LessonProgress> | undefined;
}) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(open);
  const summary = describeCounts(countContent(node.children)) || 'Lessons coming soon';

  return (
    <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          accessibilityLabel={`${node.label}, ${summary}`}
          accessibilityHint={expanded ? 'Hides what it holds' : 'Shows what it holds'}
          onPress={() => setExpanded((value) => !value)}
          android_ripple={{ color: colors.surfaceMuted }}
          style={styles.toggle}>
          <IconChip name={containerIcon(node)} size={36} />
          <View style={styles.headerText}>
            <AppText variant="subheading">{node.label}</AppText>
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
        node.children.length === 0 ? (
          <>
            <Divider inset={0} />
            <AppText variant="caption" color="textMuted" style={styles.empty}>
              The centre has not added anything here yet.
            </AppText>
          </>
        ) : (
          contentRows(node.children, { courseId, parentKey: node.key, tests, progress }).map(
            (row, index) => (
              <View key={node.children[index]?.key ?? index}>
                <Divider inset={0} />
                {row}
              </View>
            ),
          )
        )
      ) : null}
    </View>
  );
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
