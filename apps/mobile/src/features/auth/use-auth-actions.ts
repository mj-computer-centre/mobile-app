import { useMutation } from '@tanstack/react-query';

import { forgetThisPhone } from '@/lib/push-device';
import { supabase } from '@/lib/supabase';

import { signInWithGoogle, signOutOfGoogle } from './google-sign-in';

export function useSignIn() {
  return useMutation({ mutationFn: signInWithGoogle });
}

export async function signOut(): Promise<void> {
  // While still signed in: only the phone's own person may take it off their list.
  await forgetThisPhone();
  await signOutOfGoogle();
  await supabase().auth.signOut();
}

export function useSignOut() {
  return useMutation({ mutationFn: signOut });
}
