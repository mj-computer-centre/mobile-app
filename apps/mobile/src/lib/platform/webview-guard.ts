import { requireOptionalNativeModule } from 'expo';
import type { ComponentRef } from 'react';
import { findNodeHandle, type View } from 'react-native';

interface WebViewGuard {
  /** How many WebViews at or under the view had downloading switched off. */
  blockDownloads(viewTag: number): Promise<number>;
}

// The app's own small native module (apps/mobile/modules/mcc-webview-guard). Missing in a build
// made before it existed: the caller then shows nothing rather than an unguarded page.
const guard = requireOptionalNativeModule<WebViewGuard>('MccWebViewGuard');

/** The WebView is looked for this many times, this far apart, before giving up (a second). */
const TRIES = 20;
const TRY_EVERY_MS = 50;

/**
 * Switches downloading off in the WebView inside `holder`, and says whether it did.
 *
 * An Android WebView passes every download a page starts to the phone's download manager, and a
 * page can start one without any navigation the app is asked about. Only removing the WebView's
 * download listener stops it. True means exactly that happened; false (no module, no WebView
 * found, any failure) means the WebView is not safe to give a protected page to.
 *
 * React says a view is there a moment before Android has made it, so a first look can find no
 * WebView yet: it is looked for again for up to a second before the answer is no.
 */
export async function blockWebViewDownloads(
  holder: ComponentRef<typeof View> | null,
): Promise<boolean> {
  if (!guard || !holder) return false;
  for (let attempt = 0; attempt < TRIES; attempt += 1) {
    const tag = findNodeHandle(holder);
    if (typeof tag === 'number') {
      try {
        if ((await guard.blockDownloads(tag)) > 0) return true;
      } catch {
        // The view is not there yet (or has gone): the next look will tell.
      }
    }
    await new Promise((resolve) => setTimeout(resolve, TRY_EVERY_MS));
  }
  return false;
}
