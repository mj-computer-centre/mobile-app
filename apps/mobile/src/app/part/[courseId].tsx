import { useLocalSearchParams } from 'expo-router';

import { CoursePartScreen } from '@/features/catalog';

/** A unit, lesson or chapter of a course (or a course inside it), by its key in the tree. */
export default function CoursePartRoute() {
  const { courseId, key } = useLocalSearchParams<{ courseId: string; key: string }>();
  return <CoursePartScreen courseId={courseId} partKey={key} />;
}
