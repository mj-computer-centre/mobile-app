# 0018. Documents from Google Drive, read inside the app

Date: 2026-12-09. Status: accepted.

## Context

The centre wants to give each branch its papers (a time table, a syllabus, a fee chart) by pasting a Google Drive link. Students must be able to read them and do nothing else: no download, no screenshot, "other operations prohibited". They should be on Home.

The centre already keeps these files in Drive. Uploading them again (as PDF notes are) would be a second copy to keep in step, and would not cover Google Docs and Sheets, which have no file to upload.

## Decision

1. **Store what the link points at, not the link.** `centre_documents` holds `drive_kind` (file, document, spreadsheet, presentation) and `drive_id`, each checked by a constraint. The app builds the address it opens from those two with `drivePreviewUrl`, and that function only makes Drive's preview page. A row cannot send the reader to another site, whoever wrote it.
2. **Open Drive's preview page in a locked WebView.** The preview shows the file and has no download button. `isAllowedDocumentRequest` (in `@mcc/shared`, unit-tested) keeps the top frame on that page and refuses everything else, exactly as `isAllowedPlayerRequest` does for the video player: Drive's full page (the "open in a new window" button), sign-in pages, "Use the app" intents, links inside the file, other schemes. Inner frames may load Google's hosts, never an export or download address.
3. **Take the WebView's downloading away.** Refusing addresses does not stop a download: an Android WebView hands every download to a listener, `react-native-webview` always registers one (it passes the file to the phone's download manager, with no setting to leave it out), and a page can start a download without a navigation the app is asked about. Google Slides' preview has "Download as PDF" in its own menu, and in testing that put the file in the phone's Downloads folder. The app's own small native module (`apps/mobile/modules/mcc-webview-guard`) removes the listener; with none, Android drops the download. The reader makes its WebView empty, has it guarded, and only then gives it the document's address. If the guard cannot be confirmed (an older build without the module), the address is never given and the reader says to update the app.
4. **Look at where the WebView arrives, too.** On Android the WebView waits a quarter of a second for the app's answer about a navigation and then goes ahead by itself. So every page it starts is checked again (`onLoadStart`), and a page that is not the preview is thrown away with the WebView. The video player does the same.
5. **Mark the window secure while the reader is open** (`expo-screen-capture`): Android then refuses screenshots and screen recordings of it and shows it blank in recent apps. Selecting and copying are switched off by a script injected into the preview page.
6. **Not on the website.** A browser cannot refuse a screenshot and shows the address of any page it loads. The web reader says "Read this in the app"; staff get a link to the file in Drive.
7. **A branch is a label on the document; the student's branch is a choice on the phone.** Profiles hold no branch. Adding one (asked at sign-up, changed by staff) touches sign-up, the Students pages and the privacy policy, and was not asked for; it is story STU-25.

## Consequences

- **Inside the app a file cannot be downloaded; outside it, Drive decides.** A signed-in student's app is given the Drive id, and a student with the skill to read that row can open the file in a browser. What stops a download then is Drive's own setting, "viewers and commenters cannot download, print or copy", which only the file's owner can switch on. The admin form says this on every add; a check that warns when it is off needs the Drive API (ADM-27). The plan shared with the owner says it in plain words.
- A file must be shared with "Anyone with the link". The reader has no Google account and refuses sign-in pages, and tells the student to tell the centre.
- Google can change the preview. It already sends a Doc's preview on to `/mobilebasic` on a phone; `PREVIEW_PAGES` lists that. A new redirect would show as a blank reader until it is added: the manual checklist opens one of each kind on every release.
- A folder link is refused: a folder's page links to Drive's full pages, which is the exit being closed (STU-26).
- The secure window and the download guard are native code, so documents arrive with Android build 13. Older builds have no Documents page.
- Drive's preview forbids zooming on a phone (`user-scalable=0` in the page), and a full sheet of small print cannot be read at a phone's width. The script injected into the page rewrites that line (up to 5 times) and makes the page lay itself out once so the WebView takes it up. Build 13 shipped without this, and documents could not be zoomed; build 14 has it. If Google changes how the preview is drawn, zoom may stop again: the checklist pinches one of each kind on every release.
- Google's own pages still draw their buttons: Slides shows "Download as PDF", and pressing it does nothing. Hiding Google's buttons would mean chasing its page layout; making them do nothing does not.
- Students who have not given their mobile number read no documents, the same rule as lessons (`private.can_learn()`).
- A second phone's camera still takes a picture of the screen. Nothing in an app prevents that.

## Alternatives considered

- **Upload the file to our storage** (like PDF notes): a second copy, PDFs only, and the app would then hold the bytes of the file, which is the thing not to hand out.
- **Fetch the file through an edge function** so the id never reaches the app: the function would have to send the file's bytes (or pictures of its pages) to the app instead, which is no better, and needs the Drive API and a renderer.
- **Show it on the website in a sandboxed frame:** stops the pop-out button, not a screenshot, and the address is in the page for anyone to read.
