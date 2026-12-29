import {
  drivePreviewUrl,
  isAllowedDocumentRequest,
  needsSignIn,
  type DriveLink,
} from '@mcc/shared';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';

import { blockWebViewDownloads } from '@/lib/platform/webview-guard';
import { EmptyState, LoadingState, useTheme, type IconName } from '@/ui';

export interface DocumentReaderProps {
  link: DriveLink;
  title: string;
}

type Problem = 'not_shared' | 'missing' | 'failed' | 'moved' | 'unguarded';

/** The reader is made again at most this many times after its WebView arrived somewhere else. */
const MAX_REMAKES = 2;

const PROBLEMS: Record<Problem, { icon: IconName; title: string; message: string }> = {
  unguarded: {
    icon: 'cellphone-arrow-down',
    title: 'Update the app to read this',
    message:
      'This version of the app cannot open the centre’s documents safely. Update it from the Play Store.',
  },
  not_shared: {
    icon: 'lock-outline',
    title: 'This document is not open to read',
    message:
      'The centre has to share it in Google Drive with “Anyone with the link”. Please tell the centre.',
  },
  missing: {
    icon: 'file-remove-outline',
    title: 'This document is not in Google Drive any more',
    message: 'The centre may have deleted or replaced the file. Please tell the centre.',
  },
  failed: {
    icon: 'file-alert-outline',
    title: 'Could not open this',
    message: 'Check your internet and try again.',
  },
  moved: {
    icon: 'file-alert-outline',
    title: 'Could not open this document',
    message:
      'Google Drive sent it to a page this app does not open. Please tell the centre: its link may need to be pasted again.',
  },
};

/** How far two fingers can zoom a document in: enough to read a full sheet's small print. */
const MAX_PAGE_ZOOM = 5;

// Runs inside Drive's preview page, for two things.
//  - No selecting or copying its words, no long-press menu.
//  - Two fingers zoom it. Drive's preview tells a phone the page cannot be zoomed
//    ("user-scalable=0"), and a WebView obeys: a time table made for a sheet of paper then stays
//    too small to read. The page's own line is rewritten to allow it, and again whenever the
//    page puts its own back.
const IN_THE_PAGE = `
  (function () {
    var style = document.createElement('style');
    style.textContent =
      '* { -webkit-user-select: none !important; user-select: none !important; -webkit-touch-callout: none !important; }';
    document.documentElement.appendChild(style);
    document.addEventListener('contextmenu', function (event) { event.preventDefault(); }, true);
    document.addEventListener('copy', function (event) { event.preventDefault(); }, true);

    var zoomable =
      'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=${MAX_PAGE_ZOOM}, user-scalable=yes';
    var head = document.head || document.documentElement;
    function allowZoom() {
      var meta = document.querySelector('meta[name="viewport"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'viewport');
        head.appendChild(meta);
      }
      if (meta.getAttribute('content') === zoomable) return;
      meta.setAttribute('content', zoomable);
      // A page that is standing still (a short Google Doc) takes the new line up only when it
      // is next laid out, which may be never. An empty box put in, measured and taken out
      // makes that happen now.
      var box = document.createElement('div');
      (document.body || document.documentElement).appendChild(box);
      void box.offsetHeight;
      box.remove();
    }
    allowZoom();
    new MutationObserver(allowZoom).observe(head, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['content'],
    });
  })();
  true;
`;

// What the WebView holds until its downloading has been switched off: nothing.
const NOTHING = { html: '<!doctype html><title></title>' };

/**
 * Reads one of the centre's documents inside the app, and only reads it:
 *  1. the only page it opens is Google Drive's preview of that one file; every other navigation
 *     (Drive's full page, a sign-in page, a link inside the file, another app) goes through
 *     isAllowedDocumentRequest and is cancelled;
 *  2. new windows are switched off, so "open in a new window" falls into rule 1;
 *  3. the WebView cannot download: its download handler is taken away before it is given the
 *     document's address, and if that cannot be done the address is never given. Refusing
 *     addresses is not enough, because a page can start a download without a navigation the app
 *     is asked about (Google Slides' preview has "Download as PDF" in its own menu);
 *  4. while it is on screen the phone takes no screenshot and no screen recording of it, and
 *     the list of recent apps shows it blank (Android's secure window);
 *  5. its words cannot be selected or copied.
 * Two fingers zoom the page (the WebView's own zoom, so the print stays sharp), which Drive's
 * preview would otherwise forbid on a phone.
 * Like the video player, the WebView keeps originWhitelist ['*']: a narrower list would hand
 * the addresses it does not match to the phone, which is the exit being closed.
 *
 * What the app cannot do is change the file's sharing: the centre sets "Anyone with the link"
 * in Drive (or the preview asks for sign-in, which rule 1 refuses), and switches off download
 * for viewers there.
 */
export function DocumentReader({ link, title }: DocumentReaderProps) {
  const { colors } = useTheme();
  usePreventScreenCapture('mcc-document');
  const [loaded, setLoaded] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [attempt, setAttempt] = useState(0);
  const url = drivePreviewUrl(link);
  // The WebView is made empty, has its downloading switched off, and only then is given the
  // document. Each new WebView (a retry makes one) starts unguarded again.
  const holder = useRef<ComponentRef<typeof View>>(null);
  const [guardedAttempt, setGuardedAttempt] = useState<number | null>(null);
  const guarded = guardedAttempt === attempt;
  useEffect(() => {
    let live = true;
    void blockWebViewDownloads(holder.current).then((done) => {
      if (!live) return;
      if (done) setGuardedAttempt(attempt);
      else setProblem('unguarded');
    });
    return () => {
      live = false;
    };
  }, [attempt]);

  const onShouldStartLoadWithRequest = (request: ShouldStartLoadRequest) => {
    const allowed = isAllowedDocumentRequest(
      { url: request.url, isTopFrame: request.isTopFrame },
      link,
    );
    if (!allowed && request.isTopFrame !== false) {
      // The preview sends a file that is not shared with everyone to Google's sign-in page.
      if (needsSignIn(request.url)) setProblem('not_shared');
      // Before the document has shown, a refused page is where the preview itself was going
      // (Google moved it, or the link was of another kind): say so instead of a blank reader.
      // Afterwards it is a button the student pressed, and nothing happening is the answer.
      else if (!loaded) setProblem('moved');
    }
    return allowed;
  };

  // The WebView asks before each navigation, but on Android it waits a quarter of a second for
  // the answer and then goes ahead by itself. So where it actually arrives is looked at too: a
  // page that is not the preview is thrown away, and the reader is made again (and guarded
  // again). It cannot download from there either: rule 3 holds for whatever it loads.
  const [remade, setRemade] = useState(0);
  const onLoadStart = (event: { nativeEvent: { url: string } }) => {
    const { url: arrived } = event.nativeEvent;
    if (isAllowedDocumentRequest({ url: arrived, isTopFrame: true }, link)) return;
    if (needsSignIn(arrived)) setProblem('not_shared');
    else if (remade >= MAX_REMAKES) setProblem('moved');
    else {
      setRemade(remade + 1);
      setLoaded(false);
      setAttempt((value) => value + 1);
    }
  };

  if (problem) {
    const words = PROBLEMS[problem];
    return (
      <EmptyState
        icon={words.icon}
        title={words.title}
        message={words.message}
        action={{
          label: 'Try again',
          onPress: () => {
            setProblem(null);
            setLoaded(false);
            setAttempt((value) => value + 1);
          },
        }}
      />
    );
  }

  return (
    <View
      ref={holder}
      // Looked up by the guard, so it must be a real view.
      collapsable={false}
      style={[styles.root, { backgroundColor: colors.background }]}
      accessibilityLabel={title}>
      <WebView
        key={attempt}
        source={guarded ? { uri: url } : NOTHING}
        style={styles.web}
        originWhitelist={['*']}
        onShouldStartLoadWithRequest={onShouldStartLoadWithRequest}
        setSupportMultipleWindows={false}
        onOpenWindow={(): void => undefined}
        javaScriptCanOpenWindowsAutomatically={false}
        allowsLinkPreview={false}
        allowFileAccess={false}
        injectedJavaScript={IN_THE_PAGE}
        onLoadStart={onLoadStart}
        onLoadEnd={() => {
          // The empty page loads first; the reader is ready when the document has.
          if (guarded) setLoaded(true);
        }}
        onError={() => setProblem('failed')}
        onHttpError={(event) => {
          // Only the page itself: a picture or script inside it that fails is not the document.
          const status = event.nativeEvent.statusCode;
          if (event.nativeEvent.url.split('?')[0] !== url) return;
          // 401 and 403: Drive refusing a file that is not shared. 404: no such file any more.
          setProblem(
            status === 401 || status === 403 ? 'not_shared' : status === 404 ? 'missing' : 'failed',
          );
        }}
      />
      {loaded ? null : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]}>
          <LoadingState />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  web: { flex: 1, backgroundColor: 'transparent' },
});
