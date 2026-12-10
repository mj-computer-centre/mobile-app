# Video playback: never leaving the app

The owner's firmest requirement: a video must play inside the app and **no tap may ever open YouTube** (or the browser). This page lists every way a YouTube embed can take someone out of an app, and what closes each one.

## How playback works

`features/player/lesson-player.tsx` renders `react-native-youtube-iframe`, which loads a small player page in a WebView; that page embeds YouTube's iframe player. The player page is ours (`apps/mobile/public/youtube-player.html`, from the library, MIT) and is served by the website, set with `EXPO_PUBLIC_PLAYER_PAGE_URL`. Until the website is deployed, the library's GitHub Pages copy is used.

## Exits and how each is closed

| Way out                                                                                                                                            | Closed by                                                                                                                         |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Tapping the YouTube logo, title, channel name, "Watch on YouTube", end-screen videos or ads navigates the top frame to youtube.com or an ad site.  | `onShouldStartLoadWithRequest` → `isAllowedPlayerRequest`: the top frame may only show our player page.                           |
| The library's own handler opens youtube.com links with `Linking.openURL` on iOS.                                                                   | Our handler replaces it (`webViewProps` are spread after the library's props).                                                    |
| `target=_blank` / `window.open`: on Android, react-native-webview opens a new WebView without a client, which hands the URL to the system browser. | `setSupportMultipleWindows={false}` (new windows navigate the same WebView, so the policy sees them) and an `onOpenWindow` no-op. |
| URLs that fail the WebView's `originWhitelist` are passed to `Linking.openURL`.                                                                    | Keep the library's `originWhitelist={['*']}` so every URL reaches our policy. Never narrow it.                                    |
| `intent://`, `vnd.youtube:`, `market://` links start other apps.                                                                                   | The policy allows only `https:` (and `about:blank`).                                                                              |
| The embed frame navigating to a YouTube page turns the player into the YouTube website.                                                            | Inner frames may not load `youtube.com` pages outside `/embed/`.                                                                  |
| Long-press link previews (iOS).                                                                                                                    | `allowsLinkPreview={false}`.                                                                                                      |
| YouTube's end screen of suggested videos.                                                                                                          | `rel: false` limits it to the same channel, and our "Up next" card covers the player when a video ends.                           |

The policy is pure TypeScript with unit tests (`packages/shared/src/player/navigation-policy.test.ts`).

## Full screen, zoom, and the player page

**Full screen is the app's own.** YouTube's full-screen button is switched off (`preventFullScreen`), and `useFullscreen` (`features/player/use-fullscreen.ts`) turns the phone sideways while the lesson screen hides its header, the status bar, the navigation bar and everything but the player. A page that fills the screen by itself (the WebView's own full screen) is drawn by Android outside the app's views, where the app can neither zoom it nor put keys beside it. The player is always the first child of the lesson screen in the app, whichever way the phone is held, so turning it never starts the video again. The website keeps YouTube's button.

**Zoom** is a transform on the WebView inside a clipped frame (`ZoomSurface`), with the steps and limits in `packages/shared/src/player/zoom.ts`. While zoomed, a transparent view lies over the video and takes every touch: drag, pinch, and a tap that pauses or plays. That is deliberate: the video's page takes its own touches, so gestures cannot be shared with it, and at 1× the cover is not there and YouTube's buttons work as before. Nothing about the no-exit rule changes: a touch that never reaches the WebView cannot leave it, and at 1× the same policy applies as ever.

**A pinch starts a zoom from the whole picture too** (the Android app). At 1× the page has the touch, and a WebView does not give one back, so the app has a small native view of its own around the video: the pinch catcher (`apps/mobile/modules/mcc-pinch-catcher`, used through `lib/platform/pinch-catcher.tsx`). One finger passes through it untouched. When a second finger lands it takes the touch the way a list takes one to scroll: Android sends the page "cancelled", so YouTube presses nothing, and the page hears no more until every finger has lifted. The catcher only takes and tells (`onCaughtChange`); it measures nothing. React Native reports every touch to the app's JavaScript whoever holds it, so the pinch itself is the same code as the zoomed one, and `ZoomSurface` makes the touch its own only after the catcher has said it holds it. A second finger that lands off the video is not caught, and nothing zooms. The picture grows about the point between the fingers (`zoomAbout`), so a pinch on a corner brings that corner closer. Where the catcher is missing (the website, where a browser tells nobody about touches inside another site's frame, or a build made before it) a pinch on the bare video does nothing and the + key starts the zoom.

**The player page understands the app.** `youtube-player.html` came from an older version of the library and listened for the bare words "playVideo" and "pauseVideo" on the window. The library has since sent JSON (`{ eventName }`), and the Android WebView delivers the app's messages to the document, so the page heard neither: a video did not start by itself, and could not be paused by the app. `onAppMessage` at the end of the page now takes both forms on both targets. Old builds load the same page, so their videos start by themselves too. If the library is upgraded, check its `PlayerScripts.js` against this page again.

**Where the WebView arrives is checked as well as where it asks to go.** On Android the WebView waits 250 ms for the app's answer to `onShouldStartLoadWithRequest` and then loads the page anyway, so a tap while the app is busy could turn the player into the YouTube website. `onLoadStart` looks at each page the WebView actually starts, and one that fails the same policy remakes the player (at most three times).

**A pause is copied into the app's state only once it has lasted** (0.7 s): dragging YouTube's time bar reports "paused" for a moment, and answering that with a pause would stop the video the student has just moved. A video that has ended is no longer "wanted", so coming back from another screen does not start it again.

**While another screen is in front** of the lesson (its notes, a comment thread) the app pauses the video and plays it again on return, if it was playing. **The screen is kept on** while the video plays or buffers (`useKeepScreenOn`), and let go when it pauses.

## What remains true

- The YouTube logo stays visible: YouTube's terms require the branding. Tapping it does nothing.
- YouTube's terms discourage blocking parts of the player; the owner accepted this small risk (plan, "Things to know").
- YouTube may show ads; the app cannot remove them.
- An Unlisted video can still be watched on YouTube by anyone who has its link. Paid courses will move to private hosting (PAY-02).
- On the **website**, browsers do not let a page stop links inside a cross-origin iframe; the guarantee is for the Android app.
- Videos with "Allow embedding" switched off, or set to Private, cannot play. The admin panel flags them when they are added (`playbackProblem`).

## Manual check on a real phone (every release)

See the "No-exit checklist" in [TESTING.md](../TESTING.md).
