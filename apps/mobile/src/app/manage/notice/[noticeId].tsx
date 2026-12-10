import { useLocalSearchParams } from 'expo-router';

import { NoticeEditorScreen } from '@/features/admin';

export default function NoticeEditorRoute() {
  const { noticeId } = useLocalSearchParams<{ noticeId: string }>();
  return <NoticeEditorScreen noticeId={noticeId} />;
}
