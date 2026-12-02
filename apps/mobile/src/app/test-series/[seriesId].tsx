import { useLocalSearchParams } from 'expo-router';

import { TestSeriesScreen } from '@/features/tests';

export default function TestSeriesRoute() {
  const { seriesId } = useLocalSearchParams<{ seriesId: string }>();
  return <TestSeriesScreen seriesId={seriesId} />;
}
