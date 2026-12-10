import {
  findLessonContext,
  formatDuration,
  lessonsInOrder,
  parentKeyOf,
  resumeAt,
  videoList,
  type CourseDetail,
  type LessonContext,
  type LessonProgress,
  type VideoLesson,
} from '@mcc/shared';
import { NavigationBar } from 'expo-navigation-bar';
import { Redirect, router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useEffectEvent, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Breadcrumbs, contentRows, useCourseDetail } from '@/features/catalog';
import { CommentsSection } from '@/features/comments';
import { LiveBadge, useLiveLessons, useLiveMarks } from '@/features/live';
import { useMyProgress, useRecordProgress } from '@/features/progress';
import { routes } from '@/lib/routes';
import {
  AppText,
  Badge,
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

import { VideoRating } from '../components/video-rating';
import { LessonPlayer } from '../lesson-player';
import { useFullscreen } from '../use-fullscreen';

export interface LessonScreenProps {
  courseId: string;
  lessonId: string;
  /** The key of the place it was opened from, when the video sits in several. */
  from?: string;
}

export function LessonScreen({ courseId, lessonId, from }: LessonScreenProps) {
  const course = useCourseDetail(courseId);
  // Waited for, so the video starts where the student left it (never a second later).
  const progress = useMyProgress();
  // Waited for the first time too: a class that is on now starts at the live moment, not where
  // the student left it. A list that fails to load does not hold the video back.
  const lives = useLiveLessons();

  if (course.isPending || progress.isPending || lives.isLoading) return <LoadingState />;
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
      // A failed load starts from the beginning, and is not saved over what the database has.
      progress={progress.isSuccess ? progress.data : null}
    />
  );
}

function VideoLessonView({
  courseId,
  course,
  context,
  progress,
}: {
  courseId: string;
  course: CourseDetail;
  context: LessonContext & { lesson: VideoLesson };
  progress: LessonProgress[] | null;
}) {
  const { isWide } = useLayout();
  const record = useRecordProgress();
  const { lesson, parent, siblings, trail, nextVideo } = context;
  const progressByLesson = new Map((progress ?? []).map((item) => [item.lessonId, item]));
  const liveMarks = useLiveMarks();
  const live = liveMarks.get(lesson.id);
  // Decided once, when the lesson opens: later saves must not move where it starts. A class
  // that is on now starts at the live moment.
  const [startAt] = useState(() =>
    live?.now ? 0 : resumeAt(progressByLesson.get(lesson.id), lesson.durationSeconds),
  );
  // The app keeps the video's full screen (and its zoom) itself. On the website the browser's
  // own full screen is used, from YouTube's button.
  const ownFullscreen = Platform.OS !== 'web';
  const { fullscreen, setFullscreen } = useFullscreen();

  const save = (positionSeconds: number, durationSeconds: number | null) => {
    // A class that is on has no length yet: YouTube gives the time it has run so far, so any
    // place in it would look like the end, and the class would be marked watched for good.
    if (live?.now) return;
    record({
      lessonId: lesson.id,
      courseId,
      kind: 'video',
      positionSeconds,
      durationSeconds: durationSeconds ?? lesson.durationSeconds,
    });
  };
  // Opening a video counts as starting it, and makes it the one "Continue" offers.
  const saveOpened = useEffectEvent(() => {
    if (!progress) return;
    if (live?.now) {
      record({
        lessonId: lesson.id,
        courseId,
        kind: 'video',
        positionSeconds: 0,
        durationSeconds: null,
      });
    } else save(startAt, null);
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
      {...(ownFullscreen ? { fullscreen, onFullscreenChange: setFullscreen } : {})}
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
        {live?.now ? (
          <LiveBadge label="LIVE NOW" />
        ) : live ? (
          <Badge label={`Live class · ${live.label}`} tone="primary" icon="access-point" />
        ) : null}
        <AppText variant="title" accessibilityRole="header">
          {lesson.title}
        </AppText>
        <Breadcrumbs courseId={courseId} courseTitle={course.title} trail={trail} />
        {lesson.durationSeconds && !live ? (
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
      <VideoRating lessonId={lesson.id} />
    </View>
  );
  // What sits beside the video: the other videos, and smaller groups. Notes and tests are on
  // the course's Notes and Tests tabs.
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
        {contentRows(videoList(siblings), {
          courseId,
          parentKey: parent?.key,
          activeLessonId: lesson.id,
          replaceOnOpen: true,
          progress: progressByLesson,
          live: liveMarks,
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

  // The website on a wide screen: the video in the page, the list beside it.
  if (!ownFullscreen && isWide) {
    return (
      <Screen edges={[]} width="wide">
        <Stack.Screen options={{ title: placeName }} />
        <View style={styles.columns}>
          <View style={styles.main}>
            <View style={styles.rounded}>{player}</View>
            {details}
            {comments}
          </View>
          <View style={styles.side}>{playlist}</View>
        </View>
      </Screen>
    );
  }

  // The app, and a phone's browser: the video stays at the top while the page under it
  // scrolls. In the app the video is always the first thing in this view, whichever way the
  // phone is held and however wide it is, so that turning it sideways for full screen never
  // starts the video again; full screen hides everything else.
  return (
    <View style={styles.root}>
      <Stack.Screen options={{ title: placeName, headerShown: !fullscreen }} />
      {fullscreen ? <StatusBar hidden /> : null}
      {fullscreen && Platform.OS === 'android' ? <NavigationBar hidden /> : null}
      <View style={fullscreen ? styles.fill : null}>{player}</View>
      <View style={fullscreen ? styles.hidden : styles.fill}>
        <Screen edges={[]} width="wide">
          {isWide ? (
            <View style={styles.columns}>
              <View style={styles.main}>
                {details}
                {comments}
              </View>
              <View style={styles.side}>{playlist}</View>
            </View>
          ) : (
            <>
              {details}
              {comments}
              {playlist}
            </>
          )}
        </Screen>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fill: { flex: 1 },
  hidden: { display: 'none' },
  overlay: { alignItems: 'center', gap: spacing.sm },
  centre: { textAlign: 'center' },
  details: { gap: spacing.lg },
  titles: { gap: spacing.xs, alignItems: 'flex-start' },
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
