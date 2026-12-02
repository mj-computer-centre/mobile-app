import { useLocalSearchParams } from 'expo-router';

import { useIsSignedIn } from '@/features/auth';
import { SiteTestsScreen } from '@/features/site';
import { TestsScreen } from '@/features/tests';

export default function TestsRoute() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const signedIn = useIsSignedIn();
  return signedIn ? (
    <TestsScreen tab={tab === 'series' ? 'series' : 'tests'} />
  ) : (
    <SiteTestsScreen />
  );
}
