import {
  formatDuration,
  formatFileSize,
  type Lesson,
  type LessonProgress,
  type LiveMark,
} from '@mcc/shared';
import { Pressable, StyleSheet, View, type PressableStateCallbackType } from 'react-native';

import { LiveBadge } from '@/features/live';
import { AppText, Badge, IconChip, ProgressBar, spacing, Thumbnail, useTheme } from '@/ui';

const THUMBNAIL_WIDTH = 104;

function describe(lesson: Lesson): string {
  if (lesson.kind === 'pdf')
    return lesson.sizeBytes ? `PDF notes · ${formatFileSize(lesson.sizeBytes)}` : 'PDF notes';
  return lesson.notes ? 'Video · with notes' : 'Video';
}

type RowState = PressableStateCallbackType & { hovered?: boolean };

/** One video, with its thumbnail and length, or one PDF. */
export function LessonRow({
  lesson,
  onPress,
  active,
  caption,
  progress,
  live,
}: {
  lesson: Lesson;
  onPress: () => void;
  /** The lesson playing now, in the list under the player. */
  active?: boolean;
  /** Replaces the line under the title ("With the video “Mail merge”"). */
  caption?: string | undefined;
  /** The student's progress in it: a Watched or Opened badge, or how far into the video. */
  progress?: Pick<LessonProgress, 'done' | 'positionSeconds' | 'durationSeconds'> | undefined;
  /** For a video that is a live class: "Live now", or when it starts. */
  live?: LiveMark | undefined;
}) {
  const { colors } = useTheme();
  const line = caption ?? (live ? 'Live class' : describe(lesson));
  const length =
    progress?.durationSeconds ?? (lesson.kind === 'video' ? lesson.durationSeconds : null);
  // Part-way through a video: how far, as a bar. Done: a badge.
  const partWay =
    lesson.kind === 'video' && progress && !progress.done && length && progress.positionSeconds > 0
      ? progress.positionSeconds / length
      : null;
  const doneLabel = progress?.done ? (lesson.kind === 'video' ? 'Watched' : 'Opened') : null;
  const status =
    live?.label ?? doneLabel ?? (partWay !== null ? `Watched ${Math.round(partWay * 100)}%` : null);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${lesson.title}, ${line}${status ? `, ${status}` : ''}${active ? ', playing now' : ''}`}
      accessibilityHint={lesson.kind === 'video' ? 'Plays the video' : 'Opens the notes'}
      accessibilityState={{ selected: Boolean(active) }}
      onPress={onPress}
      android_ripple={{ color: colors.surfaceMuted }}
      style={(state: RowState) => [
        styles.row,
        active && { backgroundColor: colors.primarySoft },
        !active && (state.pressed || state.hovered) && { backgroundColor: colors.surfaceMuted },
      ]}>
      {/* The video playing now: a bar down its left edge, a darkened picture, a blue title. */}
      {active ? <View style={[styles.stripe, { backgroundColor: colors.primary }]} /> : null}
      {lesson.kind === 'video' ? (
        <Thumbnail
          uri={lesson.thumbnailUrl}
          width={THUMBNAIL_WIDTH}
          fallbackIcon="play-circle-outline"
          caption={lesson.durationSeconds ? formatDuration(lesson.durationSeconds) : undefined}
          playing={active}
        />
      ) : (
        <View style={styles.pdf}>
          <IconChip name="file-document-outline" tone="danger" size={44} />
        </View>
      )}
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={2} color={active ? 'primary' : undefined}>
          {lesson.title}
        </AppText>
        <AppText variant="caption" color="textMuted" numberOfLines={1}>
          {line}
        </AppText>
        {live?.now ? (
          <LiveBadge label="LIVE NOW" />
        ) : live ? (
          <Badge label={live.label} tone="primary" icon="access-point" />
        ) : active ? (
          <Badge label="Playing now" tone="primary" icon="play" />
        ) : doneLabel ? (
          <Badge label={doneLabel} tone="success" icon="check" />
        ) : null}
        {partWay !== null && !active && !live ? <ProgressBar value={partWay} height={4} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  stripe: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  pdf: { width: THUMBNAIL_WIDTH, alignItems: 'center' },
  text: { flex: 1, gap: 3 },
});
