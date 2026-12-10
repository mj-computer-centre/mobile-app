import { useLocalSearchParams } from 'expo-router';

import { DocumentEditorScreen } from '@/features/admin';

export default function DocumentEditorRoute() {
  const { documentId } = useLocalSearchParams<{ documentId: string }>();
  return <DocumentEditorScreen documentId={documentId} />;
}
