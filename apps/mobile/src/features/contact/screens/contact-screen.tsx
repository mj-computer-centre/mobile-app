import { View } from 'react-native';

import { AppText, ErrorState, Screen, SkeletonRows, spacing } from '@/ui';

import { useCentres, useSettings } from '../api';
import { ContactDetails } from '../components/contact-details';

// Contacting the centre deliberately opens the phone dialer, WhatsApp or Maps; these are the
// only links in the app that leave it, and only when the student presses them.
export function ContactScreen() {
  const settings = useSettings();
  const centres = useCentres();
  const refetch = () => {
    void settings.refetch();
    void centres.refetch();
  };

  return (
    <Screen
      edges={[]}
      refreshing={settings.isRefetching || centres.isRefetching}
      onRefresh={refetch}>
      {settings.isError || centres.isError ? (
        <ErrorState error={settings.error ?? centres.error} onRetry={refetch} />
      ) : settings.isPending || centres.isPending ? (
        <SkeletonRows count={4} />
      ) : (
        <>
          <View style={{ gap: spacing.xs }}>
            <AppText variant="title" accessibilityRole="header">
              {settings.data.centre_name}
            </AppText>
            <AppText color="textMuted">Visit a centre, call or send a message.</AppText>
          </View>
          <ContactDetails settings={settings.data} centres={centres.data} />
        </>
      )}
    </Screen>
  );
}
