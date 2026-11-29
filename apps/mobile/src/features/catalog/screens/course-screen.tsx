import { firstVideo, lessonsInOrder, parentKeyOf, type CourseDetail } from '@mcc/shared';
import { router, Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { StaffActions } from '@/features/auth';
import { routes } from '@/lib/routes';
import {
  AppText,
  Button,
  ErrorState,
  Icon,
  LoadingState,
  Screen,
  SectionHeader,
  spacing,
  useLayout,
} from '@/ui';

import { ContentFacts } from '../components/content-facts';
import { ContentTabs } from '../components/content-tabs';
import { CourseCover } from '../components/course-cover';
import { PriceTag } from '../components/price-tag';
import { useCourseDetail } from '../hooks';

export function CourseScreen({ courseId }: { courseId: string }) {
  const course = useCourseDetail(courseId);
  const { isWide } = useLayout();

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

  const heading = (
    <View style={styles.heading}>
      <AppText variant="display" accessibilityRole="header">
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
      {start ? (
        <Button
          label="Start learning"
          icon="play"
          variant="accent"
          onPress={() => router.push(routes.lesson(detail.id, start.id, startFrom))}
        />
      ) : null}
    </View>
  );
  const staffKeys = (
    <StaffActions
      note={
        detail.isPublished
          ? 'This is the page students see. Students do not see this box.'
          : 'This course is a draft: only staff can open this page.'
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
  const contents = (
    <View style={styles.section}>
      <SectionHeader
        title="What’s inside"
        description={
          detail.contents.length > 0
            ? 'Everything in order, only the notes, or only the tests.'
            : undefined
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
            <CourseCover title={detail.title} imageUrl={detail.imageUrl} rounded />
            {buy}
            {staffKeys}
            <AboutList detail={detail} />
          </View>
        </View>
      ) : (
        <>
          <CourseCover title={detail.title} imageUrl={detail.imageUrl} rounded />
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
  section: { gap: spacing.md },
  points: { gap: spacing.sm },
  point: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  pointText: { flex: 1 },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xxxl },
  main: { flex: 3, minWidth: 0, gap: spacing.xxl },
  side: { flex: 2, minWidth: 0, maxWidth: 400, gap: spacing.xl },
});
