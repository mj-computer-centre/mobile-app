import { useLocalSearchParams } from 'expo-router';

import { TestSeriesEditorScreen } from '@/features/admin';

export default function TestSeriesEditorRoute() {
  const { seriesId } = useLocalSearchParams<{ seriesId: string }>();
  return <TestSeriesEditorScreen seriesId={seriesId} />;
}
