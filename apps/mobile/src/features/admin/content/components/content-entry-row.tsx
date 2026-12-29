import { formatDateTime, formatDuration, LEVEL_NAMES, type GroupLevel } from '@mcc/shared';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type PressableStateCallbackType } from 'react-native';

import {
  AppText,
  Badge,
  Icon,
  IconChip,
  spacing,
  Thumbnail,
  useTheme,
  useTint,
  type IconName,
  type Tone,
} from '@/ui';

import type { ContentEntry } from '../api';

const THUMBNAIL_WIDTH = 88;

export const LEVEL_ICONS: Record<GroupLevel, IconName> = {
  unit: 'folder-outline',
  lesson: 'book-open-variant',
  chapter: 'bookmark-outline',
};

/** The word that says what an entry is: "Unit", "Course", "Video", "PDF", "Test". */
export function entryKind(entry: ContentEntry): { word: string; icon: IconName; tone: Tone } {
  switch (entry.type) {
    case 'course':
      return { word: 'Course', icon: 'school-outline', tone: 'accent' };
    case 'group':
      return { word: LEVEL_NAMES[entry.level], icon: LEVEL_ICONS[entry.level], tone: 'primary' };
    case 'lesson':
      return entry.lesson.kind === 'video'
        ? { word: 'Video', icon: 'play-circle-outline', tone: 'primary' }
        : { word: 'PDF', icon: 'file-document-outline', tone: 'danger' };
    case 'test':
      return { word: 'Test', icon: 'clipboard-text-clock-outline', tone: 'success' };
  }
}

/** The line under the title: what else there is to know about this entry. */
function describe(entry: ContentEntry): string {
  switch (entry.type) {
    case 'course':
      return entry.isPublished ? 'Shown to students on its own too' : 'A draft on its own';
    case 'group':
      return entry.description || 'Open it to see or change what it holds';
    case 'lesson': {
      const { lesson } = entry;
      if (lesson.kind === 'pdf') return 'Notes to read';
      const parts = [
        lesson.durationSeconds ? formatDuration(lesson.durationSeconds) : null,
        lesson.notes ? `notes: ${lesson.notes.title}` : 'no notes',
      ];
      return parts.filter(Boolean).join(' · ');
    }
    case 'test':
      return `Opens ${formatDateTime(entry.startsAt)}`;
  }
}

function isDraft(entry: ContentEntry): boolean {
  return (entry.type === 'course' || entry.type === 'test') && !entry.isPublished;
}

type RowState = PressableStateCallbackType & { hovered?: boolean };

export interface ContentEntryRowProps {
  entry: ContentEntry;
  /** "Unit 2 – MS Word" for groups; the title for everything else. */
  title: string;
  onPress?: (() => void) | undefined;
  /** Hint for screen readers about what pressing does. */
  accessibilityHint?: string;
  /** Tools on the right: notes, up, down, remove. */
  controls: ReactNode;
}

/**
 * One entry of a course or group. The tools drop under the title when a phone is too narrow to
 * hold both, so a long title is never squeezed into a sliver beside four buttons.
 */
export function ContentEntryRow({
  entry,
  title,
  onPress,
  accessibilityHint,
  controls,
}: ContentEntryRowProps) {
  const { colors } = useTheme();
  // The colour the centre gave a course or group shows on its mark, as students will see it.
  const tint = useTint(entry.type === 'course' || entry.type === 'group' ? entry.color : null);
  const titleInk = useTint(
    entry.type === 'course' || entry.type === 'group' ? entry.textColor : null,
  )?.ink;
  const kind = entryKind(entry);
  const subtitle = describe(entry);

  const main = (
    <>
      {entry.type === 'lesson' && entry.lesson.kind === 'video' ? (
        <Thumbnail
          uri={entry.lesson.thumbnailUrl}
          width={THUMBNAIL_WIDTH}
          fallbackIcon="play-circle-outline"
        />
      ) : (
        <View style={styles.marker}>
          <IconChip name={kind.icon} tone={kind.tone} size={40} tint={tint} />
        </View>
      )}
      <View style={styles.text}>
        <View style={styles.tags}>
          <Badge label={kind.word} tone={kind.tone} />
          {isDraft(entry) ? <Badge label="Draft" tone="warning" /> : null}
        </View>
        <AppText
          variant="bodyStrong"
          numberOfLines={2}
          style={titleInk ? { color: titleInk } : undefined}>
          {title}
        </AppText>
        <AppText variant="caption" color="textMuted" numberOfLines={2}>
          {subtitle}
        </AppText>
      </View>
      {onPress ? <Icon name="chevron-right" color="textFaint" /> : null}
    </>
  );

  return (
    <View style={styles.row}>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${kind.word}: ${title}. ${subtitle}`}
          accessibilityHint={accessibilityHint}
          onPress={onPress}
          android_ripple={{ color: colors.surfaceMuted }}
          style={(state: RowState) => [
            styles.main,
            (state.pressed || state.hovered) && { backgroundColor: colors.surfaceMuted },
          ]}>
          {main}
        </Pressable>
      ) : (
        <View
          style={styles.main}
          accessible
          accessibilityLabel={`${kind.word}: ${title}. ${subtitle}`}>
          {main}
        </View>
      )}
      <View style={styles.controls}>{controls}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing.sm,
    paddingRight: spacing.sm,
  },
  main: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 240,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.xs,
  },
  marker: { width: THUMBNAIL_WIDTH, alignItems: 'center' },
  text: { flex: 1, gap: 2, minWidth: 0 },
  tags: { flexDirection: 'row', gap: spacing.xs, marginBottom: 2 },
  // Pushed to the right edge, on the title's line or on their own.
  controls: { flexDirection: 'row', alignItems: 'center', marginLeft: 'auto' },
});
