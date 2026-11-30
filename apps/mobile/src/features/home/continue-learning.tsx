import { nextToWatch, type LessonProgress } from '@mcc/shared';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { LessonRow, useCourseDetail } from '@/features/catalog';
import { useMyProgress } from '@/features/progress';
import { routes } from '@/lib/routes';
import { ListGroup, SectionHeader, spacing } from '@/ui';

/**
 * "Continue learning": the next video in the course the student opened last, the same one the
 * course page's Continue key opens. Nothing until they have started a course.
 */
export function ContinueLearning() {
  const progress = useMyProgress();
  const last = progress.data?.find((item) => item.courseId !== null);
  if (!progress.data || !last?.courseId) return null;
  return <ContinueInCourse courseId={last.courseId} progress={progress.data} />;
}

function ContinueInCourse({
  courseId,
  progress,
}: {
  courseId: string;
  progress: LessonProgress[];
}) {
  const course = useCourseDetail(courseId);
  if (!course.data) return null;
  const next = nextToWatch(course.data.contents, progress);
  if (!next) return null;
  const courseTitle = course.data.title;
  return (
    <View style={styles.section}>
      <SectionHeader
        title="Continue learning"
        description={`In ${courseTitle}`}
        action={{ label: 'Course', onPress: () => router.push(routes.course(courseId)) }}
      />
      <ListGroup>
        <LessonRow
          lesson={next.video}
          caption={next.resuming ? 'Starts where you left it' : 'Next video'}
          progress={progress.find((item) => item.lessonId === next.video.id)}
          onPress={() => router.push(routes.lesson(courseId, next.video.id, next.from))}
        />
      </ListGroup>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
});
