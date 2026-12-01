import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { runVoid } from '@/lib/data';
import { devBypass } from '@/lib/dev-bypass';
import { supabase } from '@/lib/supabase';

/** Opens closer together than this count once: switching to WhatsApp for a moment is not a visit. */
const QUIET_MS = 30 * 60_000;
let lastRecordedAt = 0;

function recordOpen() {
  const now = Date.now();
  if (now - lastRecordedAt < QUIET_MS) return;
  lastRecordedAt = now;
  const platform = Platform.OS === 'web' ? 'web' : 'android';
  runVoid(supabase().rpc('record_app_open', { p_platform: platform })).catch(() => {
    lastRecordedAt = 0; // try again the next time the app comes to the front
  });
}

/**
 * Tells the database the app (or the website) was opened: once when a signed-in person arrives,
 * and again whenever it comes back to the front after half an hour or more. Staff see the days on
 * the Students pages; it is how the closed test's "is anyone using it" is answered.
 */
export function useRecordAppOpens(signedIn: boolean): void {
  useEffect(() => {
    if (!signedIn || devBypass) return;
    recordOpen();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') recordOpen();
    });
    return () => {
      subscription.remove();
      lastRecordedAt = 0; // the next person to sign in on this phone is counted at once
    };
  }, [signedIn]);
}
