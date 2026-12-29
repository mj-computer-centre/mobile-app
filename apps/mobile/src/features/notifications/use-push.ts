import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useIsSignedIn } from '@/features/auth';
import { devBypass } from '@/lib/dev-bypass';
import { listenForPush, pushToken } from '@/lib/platform/push';
import { registerThisPhone } from '@/lib/push-device';
import { routes } from '@/lib/routes';

import { notificationsKeys } from './hooks';

/**
 * Messages from the centre as phone notifications, on Android, while someone is signed in.
 * Each time the app opens it asks for leave to show notifications (Android asks the student
 * only once), and tells the database this phone is theirs, so the push-message function can
 * reach it. A message opened from the phone's notifications opens here; one that comes in
 * while the app is open refreshes the bell.
 *
 * A failure here never shows: the message is in the bell whatever happens to the phone's copy.
 */
export function usePushNotifications(): void {
  const signedIn = useIsSignedIn();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!signedIn || devBypass || Platform.OS !== 'android') return undefined;
    let live = true;
    const register = (token: string) => void registerThisPhone(token).catch(() => undefined);
    void pushToken().then((token) => {
      if (live && token) register(token);
    });
    const stop = listenForPush({
      onToken: register,
      onArrive: () => void queryClient.invalidateQueries({ queryKey: notificationsKeys.all }),
      onOpen: (messageId) => {
        void queryClient.invalidateQueries({ queryKey: notificationsKeys.all });
        router.push(routes.message(messageId));
      },
    });
    return () => {
      live = false;
      stop();
    };
  }, [signedIn, queryClient]);
}
