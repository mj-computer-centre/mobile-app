import { useSyncExternalStore } from 'react';

import { authStorage } from './auth-storage';

const KEY = 'mcc-my-centre';
const listeners = new Set<() => void>();

function read(): string | null {
  try {
    const id = authStorage?.getItem(KEY) ?? null;
    return id && /^[0-9a-f-]{36}$/i.test(id) ? id : null;
  } catch {
    return null;
  }
}

/**
 * The branch a student said is theirs, kept on this device so Home lists that branch's
 * documents. One id and nothing else: it is a way to sort a list, not a fact about the student
 * that the centre is told (the database is never sent it). Storage that is full or switched
 * off is no error: the student is simply asked again.
 */
export function setMyCentre(centreId: string | null): void {
  try {
    if (centreId) authStorage?.setItem(KEY, centreId);
    else authStorage?.removeItem(KEY);
  } catch {
    // Without it the app asks again next time.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The chosen branch's id, or null until one is chosen. Every screen that shows it agrees. */
export function useMyCentre(): string | null {
  return useSyncExternalStore(subscribe, read, () => null);
}
