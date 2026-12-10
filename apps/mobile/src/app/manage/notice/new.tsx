import { useLocalSearchParams } from 'expo-router';

import { NoticeEditorScreen } from '@/features/admin';

export default function NewNoticeRoute() {
  const { start } = useLocalSearchParams<{ start?: string }>();
  return <NoticeEditorScreen start={start} />;
}
