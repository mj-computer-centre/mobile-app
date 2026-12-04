import { useLocalSearchParams } from 'expo-router';

import { CommentThreadScreen } from '@/features/comments';

export default function CommentThreadRoute() {
  const { commentId, focus } = useLocalSearchParams<{ commentId: string; focus?: string }>();
  return <CommentThreadScreen commentId={commentId} focusCommentId={focus} />;
}
