import {
  contentProgress,
  firstVideo,
  lessonsInOrder,
  nextToWatch,
  parentKeyOf,
  percentComplete,
  videosWatchedLabel,
  watchedShare,
  type CourseDetail,
} from '@mcc/shared';
import { router, Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { StaffActions, useStaffRole } from '@/features/auth';
import { useMyProgress } from '@/features/progress';
import { routes } from '@/lib/routes';
import {
  AppText,
  Button,
  ErrorState,
  Icon,
  LoadingState,
  Notice,
  ProgressBar,
  Screen,
  SectionHeader,
  spacing,
  useLayout,
  useTint,
} from '@/ui';

import { ContentFacts } from '../components/content-facts';
import { ContentTabs } from '../components/content-tabs';
import { CourseCover } from '../components/course-cover';
import { PriceTag } from '../components/price-tag';
import { useCourseDetail } from '../hooks';

export function CourseScreen({ courseId }: { courseId: string }) {
  const course = useCourseDetail(courseId);
  const progress = useMyProgress();
  const staff = useStaffRole() !== null;
  const { isWide } = useLayout();
  // The colour the centre chose for the course's name, as on its card.
  const titleInk = useTint(course.data?.textColor)?.ink;

  if (course.isPending) return <LoadingState />;
  if (course.isError)
    return <ErrorState error={course.error} onRetry={() => void course.refetch()} />;

  const detail = course.data;
  const start = firstVideo(detail.contents);
  // Where the first video sits, so the player lists what is beside it.
  const startFrom = start
    ? parentKeyOf(
        lessonsInOrder(detail.contents).find((entry) => entry.item.id === start.id)?.trail ?? [],
      )
    : undefined;
  // Where the student is in this course: the next video, and how many they have watched.
  const mine = progress.data ?? [];
  const next = nextToWatch(detail.contents, mine);
  const done = contentProgress(detail.contents, new Map(mine.map((item) => [item.lessonId, item])));
  const watchedAll = done.videos > 0 && done.videosWatched === done.videos;
  // Coming soon: students see the page, but nothing inside opens yet. Staff see it all.
  const notOpenYet = detail.comingSoon && !staff;
  const go = notOpenYet
    ? null
    : (next ?? (start ? { video: start, from: startFrom, resuming: false } : null));
  const goLabel = next
    ? next.resuming
      ? 'Continue watching'
      : 'Next video'
    : watchedAll
      ? 'Watch again'
      : 'Start learning';

  const heading = (
    <View style={styles.heading}>
      <AppText
        variant="display"
        accessibilityRole="header"
        style={titleInk ? { color: titleInk } : undefined}>
        {detail.title}
      </AppText>
      {detail.shortDescription ? (
        <AppText color="textMuted">{detail.shortDescription}</AppText>
      ) : null}
      <ContentFacts nodes={detail.contents} durationText={detail.durationText} />
    </View>
  );
  const buy = (
    <View style={styles.buy}>
      <PriceTag
        large
        pricePaise={detail.pricePaise}
        originalPricePaise={detail.originalPricePaise}
      />
      {notOpenYet ? (
        <Notice tone="accent" icon="clock-outline" title="Coming soon">
          The centre is preparing this course. Its videos and notes will appear here when it opens.
        </Notice>
      ) : null}
      {!notOpenYet && (done.videosProgress > 0 || next) ? (
        <View style={styles.progress}>
          <AppText variant="caption" color={watchedAll ? 'success' : 'textMuted'}>
            {watchedAll
              ? `Completed · all ${done.videos} videos watched`
              : `${percentComplete(watchedShare(done))}% complete · ${videosWatchedLabel(done) ?? ''}`}
          </AppText>
          <ProgressBar
            value={watchedAll ? 1 : watchedShare(done)}
            height={6}
            color={watchedAll ? 'success' : 'primary'}
          />
        </View>
      ) : null}
      {go ? (
        <View style={styles.go}>
          <Button
            label={goLabel}
            icon="play"
            variant="accent"
            onPress={() => router.push(routes.lesson(detail.id, go.video.id, go.from))}
          />
          {next ? (
            <AppText variant="caption" color="textMuted" numberOfLines={1}>
              {next.video.title}
            </AppText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
  const staffKeys = (
    <StaffActions
      note={
        !detail.isPublished
          ? 'This course is a draft: only staff can open this page.'
          : detail.comingSoon
            ? 'Coming soon: students see this page, but not what is inside. Switch Coming soon off in Edit to open it.'
            : 'This is the page students see. Students do not see this box.'
      }>
      <Button
        label="Edit this course"
        icon="pencil-outline"
        variant="secondary"
        compact
        onPress={() => router.push(routes.admin.course(detail.id))}
      />
    </StaffActions>
  );
  const contents = notOpenYet ? null : (
    <View style={styles.section}>
      <SectionHeader
        title="What’s inside"
        description={
          detail.contents.length > 0 ? 'Videos, notes and tests, each on its own tab.' : undefined
        }
      />
      <ContentTabs courseId={detail.id} nodes={detail.contents} parentKey={undefined} />
    </View>
  );

  return (
    <Screen
      edges={[]}
      width={isWide ? 'wide' : 'narrow'}
      refreshing={course.isRefetching}
      onRefresh={() => void course.refetch()}>
      <Stack.Screen options={{ title: detail.title }} />
      {isWide ? (
        <View style={styles.columns}>
          <View style={styles.main}>
            {heading}
            {contents}
          </View>
          <View style={styles.side}>
            <CourseCover
              title={detail.title}
              imageUrl={detail.imageUrl}
              color={detail.color}
              rounded
            />
            {buy}
            {staffKeys}
            <AboutList detail={detail} />
          </View>
        </View>
      ) : (
        <>
          <CourseCover
            title={detail.title}
            imageUrl={detail.imageUrl}
            color={detail.color}
            rounded
          />
          {heading}
          {buy}
          {staffKeys}
          <AboutList detail={detail} />
          {contents}
        </>
      )}
    </Screen>
  );
}

/** "About this course": the points the centre wrote, as a plain checked list. */
function AboutList({ detail }: { detail: CourseDetail }) {
  if (detail.aboutPoints.length === 0) return null;
  return (
    <View style={styles.section}>
      <AppText variant="heading" accessibilityRole="header">
        About this course
      </AppText>
      <View style={styles.points}>
        {detail.aboutPoints.map((point) => (
          <View key={point} style={styles.point}>
            <Icon name="check-circle" size={19} color="success" />
            <AppText style={styles.pointText}>{point}</AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.sm },
  buy: { gap: spacing.md },
  progress: { gap: spacing.xs },
  go: { gap: spacing.xs },
  section: { gap: spacing.md },
  points: { gap: spacing.sm },
  point: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  pointText: { flex: 1 },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xxxl },
  main: { flex: 3, minWidth: 0, gap: spacing.xxl },
  side: { flex: 2, minWidth: 0, maxWidth: 400, gap: spacing.xl },
});
