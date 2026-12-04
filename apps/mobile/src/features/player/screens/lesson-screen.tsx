import {
  findLessonContext,
  formatDuration,
  lessonsInOrder,
  parentKeyOf,
  resumeAt,
  type CourseDetail,
  type LessonContext,
  type LessonProgress,
  type VideoLesson,
} from '@mcc/shared';
import { Redirect, router, Stack } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  Breadcrumbs,
  contentRows,
  useCourseDetail,
  useTestLookup,
  type TestLookup,
} from '@/features/catalog';
import { CommentsSection } from '@/features/comments';
import { useMyProgress, useRecordProgress } from '@/features/progress';
import { routes } from '@/lib/routes';
import {
  AppText,
  Button,
  EmptyState,
  ErrorState,
  ListGroup,
  LoadingState,
  radius,
  Screen,
  spacing,
  useLayout,
} from '@/ui';

import { LessonPlayer } from '../lesson-player';

export interface LessonScreenProps {
  courseId: string;
  lessonId: string;
  /** The key of the place it was opened from, when the video sits in several. */
  from?: string;
}

export function LessonScreen({ courseId, lessonId, from }: LessonScreenProps) {
  const course = useCourseDetail(courseId);
  const tests = useTestLookup();
  // Waited for, so the video starts where the student left it (never a second later).
  const progress = useMyProgress();

  if (course.isPending || progress.isPending) return <LoadingState />;
  if (course.isError)
    return <ErrorState error={course.error} onRetry={() => void course.refetch()} />;

  const context = findLessonContext(course.data, lessonId, from);
  if (!context) {
    return (
      <EmptyState
        icon="video-off-outline"
        title="This lesson is no longer available"
        message="The centre may have moved or removed it."
        action={{
          label: 'Back to the course',
          onPress: () => router.replace(routes.course(courseId)),
        }}
      />
    );
  }
  if (context.lesson.kind === 'pdf') return <Redirect href={routes.notes(courseId, lessonId)} />;

  return (
    <VideoLessonView
      key={context.lesson.id}
      courseId={courseId}
      course={course.data}
      context={{ ...context, lesson: context.lesson }}
      tests={tests}
      // A failed load starts from the beginning, and is not saved over what the database has.
      progress={progress.isSuccess ? progress.data : null}
    />
  );
}

function VideoLessonView({
  courseId,
  course,
  context,
  tests,
  progress,
}: {
  courseId: string;
  course: CourseDetail;
  context: LessonContext & { lesson: VideoLesson };
  tests: TestLookup;
  progress: LessonProgress[] | null;
}) {
  const { isWide } = useLayout();
  const record = useRecordProgress();
  const { lesson, parent, siblings, trail, nextVideo } = context;
  const progressByLesson = new Map((progress ?? []).map((item) => [item.lessonId, item]));
  // Decided once, when the lesson opens: later saves must not move where it starts.
  const [startAt] = useState(() =>
    resumeAt(progressByLesson.get(lesson.id), lesson.durationSeconds),
  );

  const save = (positionSeconds: number, durationSeconds: number | null) =>
    record({
      lessonId: lesson.id,
      courseId,
      kind: 'video',
      positionSeconds,
      durationSeconds: durationSeconds ?? lesson.durationSeconds,
    });
  // Opening a video counts as starting it, and makes it the one "Continue" offers.
  const saveOpened = useEffectEvent(() => {
    if (progress) save(startAt, null);
  });
  useEffect(() => saveOpened(), []);

  const notes = lesson.notes;
  const placeName = parent ? parent.label : course.title;
  const nextFrom = nextVideo
    ? nextParentKey(course.contents, lesson, parent?.key, nextVideo)
    : undefined;
  const playNext = nextVideo
    ? () => router.replace(routes.lesson(courseId, nextVideo.id, nextFrom))
    : undefined;

  const player = (
    <LessonPlayer
      videoId={lesson.youtubeVideoId}
      startAt={startAt}
      onProgress={save}
      endOverlay={
        nextVideo && playNext ? (
          <View style={styles.overlay}>
            <AppText variant="caption" color="onHeroMuted">
              Up next
            </AppText>
            <AppText variant="subheading" color="onHero" numberOfLines={2} style={styles.centre}>
              {nextVideo.title}
            </AppText>
            <Button
              label="Play next"
              icon="skip-next"
              variant="accent"
              compact
              onPress={playNext}
            />
          </View>
        ) : (
          <AppText variant="subheading" color="onHero" style={styles.centre}>
            You have finished this course’s videos.
          </AppText>
        )
      }
    />
  );
  const details = (
    <View style={styles.details}>
      <View style={styles.titles}>
        <AppText variant="title" accessibilityRole="header">
          {lesson.title}
        </AppText>
        <Breadcrumbs courseId={courseId} courseTitle={course.title} trail={trail} />
        {lesson.durationSeconds ? (
          <AppText variant="caption" color="textMuted">
            {formatDuration(lesson.durationSeconds)}
          </AppText>
        ) : null}
        {startAt > 0 ? (
          <AppText variant="caption" color="primary">
            {`Starting where you left it, at ${formatDuration(startAt)}`}
          </AppText>
        ) : null}
      </View>
      {playNext || notes ? (
        <View style={styles.actions}>
          {playNext ? (
            <Button label="Next video" icon="skip-next" onPress={playNext} style={styles.action} />
          ) : null}
          {notes ? (
            <Button
              label="Open notes"
              icon="file-document-outline"
              variant="secondary"
              onPress={() => router.push(routes.notes(courseId, notes.id))}
              style={styles.action}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
  // What sits beside the video: the other videos and notes, tests, and smaller groups.
  const videosHere = siblings.flatMap((node) =>
    node.type === 'lesson' && node.lesson.kind === 'video' ? [node.lesson.id] : [],
  );
  const playingAt = videosHere.indexOf(lesson.id);
  const playlist = (
    <View style={styles.playlist}>
      <View style={styles.titles}>
        <AppText variant="heading" accessibilityRole="header">
          {`In ${placeName}`}
        </AppText>
        {playingAt >= 0 && videosHere.length > 1 ? (
          <AppText variant="caption" color="primary">
            {`Playing video ${playingAt + 1} of ${videosHere.length}`}
          </AppText>
        ) : null}
      </View>
      <ListGroup>
        {contentRows(siblings, {
          courseId,
          parentKey: parent?.key,
          tests,
          activeLessonId: lesson.id,
          replaceOnOpen: true,
          progress: progressByLesson,
        })}
      </ListGroup>
    </View>
  );

  // Doubts and answers about this video. Under the video on a wide screen; on a phone folded
  // under its heading, so the next videos stay within reach.
  const comments = (
    <CommentsSection
      target={{ type: 'lesson', id: lesson.id }}
      courseId={courseId}
      collapsible={!isWide}
    />
  );

  return (
    <Screen edges={[]} padded={isWide} width="wide">
      <Stack.Screen options={{ title: placeName }} />
      {isWide ? (
        <View style={styles.columns}>
          <View style={styles.main}>
            <View style={styles.rounded}>{player}</View>
            {details}
            {comments}
          </View>
          <View style={styles.side}>{playlist}</View>
        </View>
      ) : (
        <>
          {player}
          <View style={styles.body}>
            {details}
            {comments}
            {playlist}
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  overlay: { alignItems: 'center', gap: spacing.sm },
  centre: { textAlign: 'center' },
  body: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.xl },
  details: { gap: spacing.lg },
  titles: { gap: spacing.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  action: { flexGrow: 1, flexBasis: 150 },
  playlist: { gap: spacing.md },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xxl },
  main: { flex: 3, minWidth: 0, gap: spacing.xl },
  side: { flex: 2, minWidth: 0, maxWidth: 420 },
  rounded: { borderRadius: radius.lg, overflow: 'hidden' },
});

/** Where the next video sits, so its page lists what is beside it. */
function nextParentKey(
  contents: Parameters<typeof lessonsInOrder>[0],
  current: { id: string },
  currentParentKey: string | undefined,
  next: VideoLesson,
): string | undefined {
  const ordered = lessonsInOrder(contents);
  const here = ordered.findIndex(
    (entry) => entry.item.id === current.id && parentKeyOf(entry.trail) === currentParentKey,
  );
  const after = ordered.slice(here + 1).find((entry) => entry.item.id === next.id);
  return after ? parentKeyOf(after.trail) : undefined;
}
