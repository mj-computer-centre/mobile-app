import { useLocalSearchParams } from 'expo-router';

import { LessonScreen } from '@/features/player';

export default function LessonRoute() {
  const { lessonId, courseId, from } = useLocalSearchParams<{
    lessonId: string;
    courseId: string;
    from?: string;
  }>();
  return <LessonScreen lessonId={lessonId} courseId={courseId} {...(from ? { from } : {})} />;
}
