import { runVoid } from './data';
import { devBypass } from './dev-bypass';
import { supabase } from './supabase';

/**
 * This phone, as one the centre's messages can be sent to (push_devices). Registered each time
 * the app opens signed in (features/notifications/use-push.ts), and forgotten when the student
 * signs out, before the session ends: a shared phone must not go on receiving the last
 * person's messages. Deleting an account forgets its phones in the database.
 */
let registered: string | null = null;

export async function registerThisPhone(token: string): Promise<void> {
  if (devBypass) return;
  await runVoid(supabase().rpc('register_push_device', { p_token: token }));
  registered = token;
}

/** Signing out: never stands in the way of it. */
export async function forgetThisPhone(): Promise<void> {
  const token = registered;
  registered = null;
  if (!token || devBypass) return;
  await runVoid(supabase().rpc('unregister_push_device', { p_token: token })).catch(
    () => undefined,
  );
}
