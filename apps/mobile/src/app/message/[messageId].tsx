import { useLocalSearchParams } from 'expo-router';

import { MessageScreen } from '@/features/notifications';

export default function MessageRoute() {
  const { messageId } = useLocalSearchParams<{ messageId: string }>();
  return <MessageScreen messageId={messageId} />;
}
