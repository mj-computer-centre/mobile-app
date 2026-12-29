import { findNode, firstVideo, lessonsInOrder, parentKeyOf, trailTo } from '@mcc/shared';
import { router, Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { routes } from '@/lib/routes';
import {
  AppText,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  radius,
  Screen,
  spacing,
  useTint,
} from '@/ui';

import { Breadcrumbs } from '../components/breadcrumbs';
import { ContentFacts } from '../components/content-facts';
import { ContentTabs } from '../components/content-tabs';
import { containerKind } from '../components/node-look';
import { useCourseDetail } from '../hooks';

/**
 * A unit, lesson or chapter of a course (or a course inside it) on its own page: where it sits,
 * what it holds, and the same three ways to read it as the course page.
 */
export function CoursePartScreen({ courseId, partKey }: { courseId: string; partKey: string }) {
  const course = useCourseDetail(courseId);
  const found = course.data ? findNode(course.data.contents, partKey) : null;
  // The colour the centre gave this unit, lesson or chapter: its heading stands on it.
  const tint = useTint(
    found && (found.type === 'course' || found.type === 'group') ? found.color : null,
  );
  // And the colour of its name.
  const titleInk = useTint(
    found && (found.type === 'course' || found.type === 'group') ? found.textColor : null,
  )?.ink;

  if (course.isPending) return <LoadingState />;
  if (course.isError)
    return <ErrorState error={course.error} onRetry={() => void course.refetch()} />;

  const detail = course.data;
  const node = found;
  if (!node || (node.type !== 'course' && node.type !== 'group')) {
    return (
      <EmptyState
        icon="book-off-outline"
        title="This part of the course is no longer here"
        message="The centre may have moved or removed it."
        action={{
          label: 'Back to the course',
          onPress: () => router.replace(routes.course(courseId)),
        }}
      />
    );
  }

  const above = trailTo(detail.contents, partKey).slice(0, -1);
  const start = firstVideo(node.children);
  const startFrom = start
    ? (parentKeyOf(
        lessonsInOrder(node.children).find((entry) => entry.item.id === start.id)?.trail ?? [],
      ) ?? node.key)
    : undefined;

  return (
    <Screen edges={[]} refreshing={course.isRefetching} onRefresh={() => void course.refetch()}>
      <Stack.Screen options={{ title: node.title }} />
      <View
        style={[
          styles.heading,
          tint ? [styles.tinted, { backgroundColor: tint.soft, borderColor: tint.line }] : null,
        ]}>
        <Breadcrumbs courseId={courseId} courseTitle={detail.title} trail={above} />
        <Badge label={containerKind(node)} tone="primary" tint={tint} />
        <AppText
          variant="display"
          accessibilityRole="header"
          style={titleInk ? { color: titleInk } : undefined}>
          {node.type === 'group' ? node.label : node.title}
        </AppText>
        {node.description ? <AppText color="textMuted">{node.description}</AppText> : null}
        <ContentFacts nodes={node.children} />
      </View>
      {start ? (
        <Button
          label="Play the first video"
          icon="play"
          variant="accent"
          onPress={() => router.push(routes.lesson(courseId, start.id, startFrom))}
        />
      ) : null}
      <ContentTabs courseId={courseId} nodes={node.children} parentKey={node.key} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: spacing.sm, alignItems: 'flex-start' },
  tinted: { padding: spacing.lg, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
});
