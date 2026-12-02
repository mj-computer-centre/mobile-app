import { useLocalSearchParams } from 'expo-router';

import { TestsAdminScreen } from '@/features/admin';

export default function TestsAdminRoute() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  return <TestsAdminScreen tab={tab === 'series' ? 'series' : 'tests'} />;
}
