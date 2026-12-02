import { useLocalSearchParams } from 'expo-router';

import { NewTestScreen } from '@/features/admin';

export default function NewTestRoute() {
  const { seriesId } = useLocalSearchParams<{ seriesId?: string }>();
  return <NewTestScreen seriesId={seriesId} />;
}
