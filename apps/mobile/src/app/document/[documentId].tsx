import { useLocalSearchParams } from 'expo-router';

import { DocumentScreen } from '@/features/documents';

export default function DocumentRoute() {
  const { documentId } = useLocalSearchParams<{ documentId: string }>();
  return <DocumentScreen documentId={documentId} />;
}
