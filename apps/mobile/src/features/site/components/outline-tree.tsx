import { formatDuration, formatMinutes, type OutlineNode } from '@mcc/shared';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Divider, Icon, radius, spacing, useTheme, useTint, type IconName } from '@/ui';

type Container = Extract<OutlineNode, { type: 'course' | 'group' }>;

function iconOf(node: OutlineNode): IconName {
  if (node.type === 'course') return 'school-outline';
  if (node.type === 'test') return 'clipboard-text-clock-outline';
  if (node.type === 'lesson')
    return node.kind === 'video' ? 'play-circle-outline' : 'file-document-outline';
  if (node.level === 'unit') return 'book-open-page-variant-outline';
  if (node.level === 'lesson') return 'book-outline';
  return 'bookmark-outline';
}

/** What a container holds, in a few words: "3 units · 12 videos". */
function summaryOf(node: Container): string {
  let groups = 0;
  let videos = 0;
  let pdfs = 0;
  let tests = 0;
  const count = (nodes: readonly OutlineNode[]) => {
    for (const child of nodes) {
      if (child.type === 'course' || child.type === 'group') {
        groups += 1;
        count(child.children);
      } else if (child.type === 'lesson') {
        if (child.kind === 'video') videos += 1;
        else pdfs += 1;
        if (child.hasNotes) pdfs += 1;
      } else {
        tests += 1;
      }
    }
  };
  count(node.children);
  const parts: [number, string, string][] = [
    [groups, 'part', 'parts'],
    [videos, 'video', 'videos'],
    [pdfs, 'PDF', 'PDFs'],
    [tests, 'test', 'tests'],
  ];
  return (
    parts
      .filter(([value]) => value > 0)
      .map(([value, one, many]) => `${value} ${value === 1 ? one : many}`)
      .join(' · ') || 'Lessons coming soon'
  );
}

function detailOf(node: OutlineNode): string | null {
  if (node.type === 'lesson') {
    if (node.kind === 'pdf') return 'PDF';
    const length = node.durationSeconds ? formatDuration(node.durationSeconds) : 'Video';
    return node.hasNotes ? `${length} · with notes` : length;
  }
  if (node.type === 'test')
    return node.durationMinutes ? `Test · ${formatMinutes(node.durationMinutes)}` : 'Test';
  return null;
}

/**
 * A course's table of contents for visitors: courses, units, lessons and chapters open in place
 * to show what they hold, at any depth. Nothing here plays.
 */
export function OutlineTree({ nodes }: { nodes: readonly OutlineNode[] }) {
  const firstContainer = nodes.findIndex((node) => node.type === 'course' || node.type === 'group');
  return (
    <View style={styles.list}>
      {nodes.map((node, index) =>
        node.type === 'course' || node.type === 'group' ? (
          <OutlinePanel key={node.key} node={node} open={index === firstContainer} />
        ) : (
          <OutlineLeafCard key={node.key} node={node} />
        ),
      )}
    </View>
  );
}

function OutlinePanel({ node, open }: { node: Container; open: boolean }) {
  const { colors } = useTheme();
  // The colour the centre gave it, as in the app: its heading stands on it.
  const tint = useTint(node.color);
  const titleInk = useTint(node.textColor)?.ink;
  const [expanded, setExpanded] = useState(open);
  const summary = summaryOf(node);
  return (
    <View
      style={[
        styles.panel,
        { backgroundColor: colors.surface, borderColor: tint?.line ?? colors.border },
      ]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${node.label}, ${summary}`}
        onPress={() => setExpanded((value) => !value)}
        style={[styles.header, tint ? { backgroundColor: tint.soft } : null]}>
        <Icon name={iconOf(node)} size={22} color="primary" ink={tint?.ink} />
        <View style={styles.grow}>
          <AppText variant="subheading" style={titleInk ? { color: titleInk } : undefined}>
            {node.label}
          </AppText>
          <AppText variant="caption" color="textMuted">
            {summary}
          </AppText>
        </View>
        <Icon name={expanded ? 'chevron-up' : 'chevron-down'} color="textMuted" />
      </Pressable>
      {expanded ? <OutlineChildren nodes={node.children} depth={1} /> : null}
    </View>
  );
}

/** What a container holds, indented one step for each level down. */
function OutlineChildren({ nodes, depth }: { nodes: readonly OutlineNode[]; depth: number }) {
  return (
    <>
      {nodes.map((child) => (
        <View key={child.key}>
          <Divider inset={0} />
          <OutlineLine node={child} depth={depth} />
          {child.type === 'course' || child.type === 'group' ? (
            <OutlineChildren nodes={child.children} depth={depth + 1} />
          ) : null}
        </View>
      ))}
    </>
  );
}

function OutlineLine({ node, depth }: { node: OutlineNode; depth: number }) {
  const container = node.type === 'course' || node.type === 'group';
  const tint = useTint(container ? node.color : null);
  const titleInk = useTint(container ? node.textColor : null)?.ink;
  const detail = detailOf(node);
  return (
    <View
      style={[
        styles.line,
        { paddingLeft: spacing.lg + (depth - 1) * spacing.xl },
        tint ? { backgroundColor: tint.soft } : null,
      ]}>
      <Icon
        name={iconOf(node)}
        size={20}
        color={container ? 'primary' : 'textMuted'}
        ink={tint?.ink}
      />
      <AppText
        variant={container ? 'bodyStrong' : 'body'}
        style={[styles.grow, titleInk ? { color: titleInk } : null]}
        numberOfLines={2}>
        {container ? node.label : node.title}
      </AppText>
      {detail ? (
        <AppText variant="caption" color="textMuted">
          {detail}
        </AppText>
      ) : null}
    </View>
  );
}

/** A video, PDF or test straight in the course, on its own surface. */
function OutlineLeafCard({ node }: { node: OutlineNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <OutlineLine node={node} depth={1} />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  panel: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    minHeight: 64,
  },
  grow: { flex: 1 },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingRight: spacing.lg,
  },
});
