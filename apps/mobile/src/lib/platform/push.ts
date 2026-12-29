import { PUSH_CHANNEL_ID, PUSH_DATA_KIND } from '@mcc/shared';
import type * as NotificationsModule from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * The phone's side of a message from the centre arriving as a notification. The token is what
 * Firebase Cloud Messaging calls this copy of the app; the database keeps it with the student's
 * account (register_push_device) so the push-message function can send to it.
 *
 * Only an Android build with a Firebase project in it (google-services.json, see
 * docs/operations/supabase.md) can have a token: everywhere else `pushToken` gives null, and the
 * messages are still in the bell.
 *
 * The library is loaded only when it is needed, and only on Android: a development build made
 * before it was added has no native half, and must still open.
 */

type Notifications = typeof NotificationsModule;

let loading: Promise<Notifications | null> | null = null;

function load(): Promise<Notifications | null> {
  if (Platform.OS !== 'android') return Promise.resolve(null);
  loading ??= import('expo-notifications').then(
    (module) => {
      // A message that arrives while the app is open shows as a banner too.
      module.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });
      return module;
    },
    () => null,
  );
  return loading;
}

/**
 * Asks once for leave to show notifications (Android 13 asks the student; older phones allow
 * it), and returns this phone's token, or null when there is none to be had: refused, no
 * Firebase project in this build, or not Android.
 */
export async function pushToken(): Promise<string | null> {
  const notifications = await load();
  if (!notifications) return null;
  try {
    // Android shows its question only once a channel exists, so the channel comes first.
    await notifications.setNotificationChannelAsync(PUSH_CHANNEL_ID, {
      name: 'Messages from the centre',
      description: 'Holidays, today’s class, an update to install: what the centre tells everyone.',
      importance: notifications.AndroidImportance.HIGH,
    });
    const asked = await notifications.getPermissionsAsync();
    const allowed =
      asked.granted ||
      (asked.canAskAgain && (await notifications.requestPermissionsAsync()).granted);
    if (!allowed) return null;
    const token = await notifications.getDevicePushTokenAsync();
    return typeof token.data === 'string' ? token.data : null;
  } catch {
    // A build without a Firebase project cannot have a token. Nothing to tell the student.
    return null;
  }
}

/** The message a notification is about, when it is one of the centre's messages. */
function messageIdOf(response: NotificationsModule.NotificationResponse | null): string | null {
  const data = response?.notification.request.content.data as Record<string, unknown> | undefined;
  return data?.kind === PUSH_DATA_KIND && typeof data.messageId === 'string'
    ? data.messageId
    : null;
}

/**
 * Listens while the app runs: `onToken` when Firebase gives this phone a new token, `onArrive`
 * when a message comes in while the app is open, `onOpen` with the message a student opens
 * from a notification (and, once, the one that started the app). Returns the way to stop.
 */
export function listenForPush({
  onToken,
  onArrive,
  onOpen,
}: {
  onToken: (token: string) => void;
  onArrive: () => void;
  onOpen: (messageId: string) => void;
}): () => void {
  let live = true;
  const stops: (() => void)[] = [];
  void load().then((notifications) => {
    if (!notifications || !live) return;
    try {
      const first = messageIdOf(notifications.getLastNotificationResponse());
      if (first) {
        notifications.clearLastNotificationResponse();
        onOpen(first);
      }
      const tokens = notifications.addPushTokenListener((token) => {
        if (typeof token.data === 'string') onToken(token.data);
      });
      const arrived = notifications.addNotificationReceivedListener(() => onArrive());
      const opened = notifications.addNotificationResponseReceivedListener((response) => {
        const id = messageIdOf(response);
        if (id) onOpen(id);
      });
      stops.push(
        () => tokens.remove(),
        () => arrived.remove(),
        () => opened.remove(),
      );
    } catch {
      // No native half in this build: there is nothing to listen to.
    }
  });
  return () => {
    live = false;
    for (const stop of stops) stop();
  };
}
