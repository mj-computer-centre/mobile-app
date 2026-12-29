import { Stack } from 'expo-router';

import { upArrowOptions } from '@/app-shell/header-back';
import { useHeaderOptions } from '@/app-shell/header-options';
import { useTheme } from '@/ui';

/** Admin screens beyond the Admin tab. Only reachable by staff (see the root layout's gate). */
export default function ManageLayout() {
  const header = useHeaderOptions();
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={({ route, navigation }) => ({
        ...header,
        contentStyle: { backgroundColor: colors.background },
        // After a refresh there is no history: an arrow up to the screen's list instead.
        ...upArrowOptions('manage', route, navigation.canGoBack()),
      })}>
      <Stack.Screen name="course/new" options={{ title: 'New course' }} />
      <Stack.Screen name="course/[courseId]" options={{ title: 'Edit course' }} />
      <Stack.Screen name="section/[sectionId]" options={{ title: 'Edit' }} />
      <Stack.Screen name="library" options={{ title: 'Library' }} />
      <Stack.Screen name="tests" options={{ title: 'Tests and series' }} />
      <Stack.Screen name="test/new" options={{ title: 'New test' }} />
      <Stack.Screen name="test/[testId]/index" options={{ title: 'Edit test' }} />
      <Stack.Screen name="test/[testId]/results" options={{ title: 'Results' }} />
      <Stack.Screen name="test/[testId]/attempt/[attemptId]" options={{ title: 'Answers' }} />
      <Stack.Screen name="test-series/index" options={{ title: 'Tests' }} />
      <Stack.Screen name="test-series/new" options={{ title: 'New test series' }} />
      <Stack.Screen name="test-series/[seriesId]" options={{ title: 'Edit test series' }} />
      <Stack.Screen name="comments" options={{ title: 'Comments' }} />
      <Stack.Screen name="students" options={{ title: 'Students' }} />
      <Stack.Screen name="student/[userId]" options={{ title: 'Student' }} />
      <Stack.Screen name="messages" options={{ title: 'Messages' }} />
      <Stack.Screen name="notices" options={{ title: 'Home notices' }} />
      <Stack.Screen name="notice/new" options={{ title: 'New notice' }} />
      <Stack.Screen name="notice/[noticeId]" options={{ title: 'Edit notice' }} />
      <Stack.Screen name="documents" options={{ title: 'Documents' }} />
      <Stack.Screen name="document/new" options={{ title: 'New document' }} />
      <Stack.Screen name="document/[documentId]" options={{ title: 'Edit document' }} />
      <Stack.Screen name="settings" options={{ title: 'Centre details' }} />
      <Stack.Screen name="staff" options={{ title: 'Staff' }} />
    </Stack>
  );
}
