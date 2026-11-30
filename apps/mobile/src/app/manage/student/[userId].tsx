import { useLocalSearchParams } from 'expo-router';

import { StudentScreen } from '@/features/admin';

export default function StudentRoute() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  return <StudentScreen userId={userId} />;
}
