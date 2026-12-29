# Architecture overview

One Expo codebase builds the Android app and the website. The website is three things at one address: public pages anyone can read, the same student app as on the phone, and the admin panel. All of it talks directly to Supabase; row-level security in Postgres decides what each person may read or change. Edge functions handle what the app must not do itself, because each needs a key that stays secret: calling the YouTube Data API, deleting accounts, keeping pictures on Cloudinary, and drawing course pictures with AI.

```
                ┌──────────────────────────────┐
  Students ───▶ │ Android app (Expo, RN 0.88)  │──┐   reads catalog, takes tests, writes own profile
                └──────────────────────────────┘  │
                ┌──────────────────────────────┐  │   PostgREST + Auth + Storage
  Visitors ───▶ │ Website (same code, Expo web │──┼──────────────────────────────▶ Supabase
  Students ───▶ │ export, static single-page   │  │   (Postgres with RLS, Storage
  Owner/staff ─▶│ app): public pages, student  │  │    bucket `notes` for the PDFs)
                │ app, admin panel             │  │
                └──────────────────────────────┘  ▼
                              │ youtube-meta   Edge functions (Deno) ──▶ YouTube Data API v3
                              ├──────────────▶ delete-account ─────────▶ Supabase Auth admin
                              ├──────────────▶ upload-image, remove-images ─▶ Cloudinary
                              └──────────────▶ course-image ───────────▶ Cloudflare Workers AI

  Video playback: app WebView ──▶ our player page (on the website) ──▶ YouTube iframe embed
  Pictures:       app ──▶ Cloudinary's CDN (course covers, resized on the way)
```

## Pictures

Course covers are kept on Cloudinary, not in Supabase Storage ([ADR 0011](../adr/0011-pictures-on-cloudinary.md)). Home banners were kept the same way until 6 Dec 2026, when notices took their place; the functions still take a banner, for builds from before that.

- **Storing.** Staff choose a picture; the app sends its bytes to the `upload-image` function, which checks the caller is staff, checks the size and the file's first bytes, and uploads it to Cloudinary with a signed request. The function answers with the picture's URL, and the app saves that URL on the course (`courses.thumbnail_path`) or banner (`banners.image_path`) under the usual row-level security. The Cloudinary keys exist only in the functions' secrets.
- **Showing.** `sizedImageUrl` (`packages/shared/src/images`) turns the stored URL into the one the app loads: cropped to 16:9 from the centre, at one of two widths, in the smallest format the device accepts. A cover is 15 to 30 KB. Pictures from before Cloudinary are paths in the old `media` bucket and are still shown from there.
- **Removing.** When a cover is replaced or a banner deleted, the app asks `remove-images` to delete the old picture. The function only removes pictures in this app's Cloudinary folder that no course or banner still uses.
- **AI covers.** **Make one with AI** asks the `course-image` function for four pictures, one request each ([ADR 0012](../adr/0012-ai-course-pictures.md)). The function draws them with FLUX.1 [schnell] on Cloudflare Workers AI and returns them without storing anything; the one the admin chooses is stored like an uploaded picture. The course's name and description are never sent to the model: they only choose what to draw (`supabase/functions/_shared/cover-prompt.ts`).

## Home notices

What the centre wants every student to read first ("Today's class", "Update the app") sits inside the greeting on Home, in the app and on the website after sign-in. Staff write notices in Admin → Home notices; the table is `home_notices` ([data-model.md](data-model.md)).

- **One query for both sides.** `useHomeNotices` (`features/home`) reads the table. Row-level security gives a student the notices that are on and not past their end time, and gives staff every one, so the admin's list reads the same query and a change shows on Home on the same device at once.
- **What Home shows** is decided by `noticesFor` (`packages/shared/src/home`): the notices meant for this place (`audience`: everywhere, the Android app only, the website only), the first three of them, and none whose end time has passed since they were fetched. The query is asked again when the app or the tab comes back to the front, at most once a minute.
- **A notice's look is the app's own.** `kind` picks an icon and whether the notice is lit (only "important" is); a notice cannot bring a colour or a picture.
- **Its one button** opens the app's Play Store page (the link in Centre details, or else the page for the app's package), a course the student can open, or an `https` address the centre typed, in the phone's browser. Nothing here plays a video: rule 1 is about the player and is untouched.
- **Order on Home.** A test that can be taken now comes before the notices, because its clock is running; any other test comes after them.
- A new notice does not ring the bell (ADM-22). Builds 12 and older do not know notices and show Home without them.
- **What else Home holds** (since 29 December 2026, the owner's wish to keep it to what is happening now): a live class, the tests that can be taken, Continue learning, and the centre's newest messages. The courses are on the Courses tab, the documents at its foot, and the centre's numbers and branches on the Contact tab only.

## Messages from the centre

Staff write a message once, in Admin → Messages, and every student has it ([ADR 0021](../adr/0021-messages-and-phone-notifications.md)). Tables `centre_messages`, `centre_message_reads` and `push_devices`; students' side in `features/notifications`, staff's in `features/admin/messages`.

- **In the app.** The bell lists messages under "From the centre", above the comments and replies, and counts the unread ones with its own (`useBellCount`). Home shows the newest two from the last three days on its stage, under the notices (`HomeMessages`, `messagesForHome`). A message opens on its own page (`/message/<id>`), which reads it.
- **On the phone.** On Android, while someone is signed in, `usePushNotifications` asks once for leave to notify, gets the phone's FCM token (`lib/platform/push.ts`, which loads `expo-notifications` only when needed) and gives it to the database (`lib/push-device.ts`); signing out takes it off first. After a message is written, the admin screen asks `push-message` to send it; the function sends to every phone through Firebase Cloud Messaging and records how many it reached. A notification opens the message; one that comes while the app is open refreshes the bell.
- **Without Firebase** (no `google-services.json` in the build, or no `FIREBASE_SERVICE_ACCOUNT_JSON` secret) nothing breaks: messages are in the app only, and Admin → Messages says so. Setup: [operations/supabase.md](../operations/supabase.md), section 8.
- Personal data: the token and who read what are never written to the device's cache (the queries sit under `['notifications', …]`); the token is held in memory only, to take it off at sign-out.

## Live classes

A live class is a video lesson whose YouTube video is a live stream. There is no separate table or admin screen: staff add the stream's link to a unit like any video ([ADR 0019](../adr/0019-live-classes.md)).

- **YouTube decides, not the clock.** `lessons.live_status` is `upcoming`, `live` or null. `youtube-meta` reports a new video's state when staff add it (`liveColumns` in `@mcc/shared` turns that into the two columns); from then on the `live-status` edge function asks YouTube and writes what it hears: started, moved, ended (the lesson becomes an ordinary video with a length), or gone. The decision itself is `nextLiveState` in `supabase/functions/_shared/live-state.ts`, unit-tested from `packages/shared`.
- **Who asks, and how often.** Any signed-in client may call `live-status`; Home does while it is in front and a class is on or due within half an hour (`needsLiveCheck`). However many phones ask, `claim_live_check` gives one turn in 45 seconds, and one request to YouTube covers every stream (1 unit of the API's daily 10,000).
- **What the app reads** is `live_lessons()`: the classes the caller can open, with a course and a place to open each from. `features/live` holds the query (`useLiveLessons`), the Home card (`HomeLive`), the red mark (`LiveBadge`) and the marks for course lists (`useLiveMarks`). `features/catalog` and `features/player` import it; it imports neither.
- **A class that is on** starts at the live moment, not where the student left it.
- Not built: a bell or push notification when a class starts (ADM-28).

## Documents

The centre's papers (a time table, a syllabus) are Google Drive files that students read inside the app ([ADR 0018](../adr/0018-documents-from-drive.md)). Table `centre_documents`; students' side in `features/documents`, staff's in `features/admin/documents`.

- **A link is read once, when staff paste it** (`readDriveLink` in `packages/shared/src/documents/drive.ts`), into a kind and an id. Only those are stored. `drivePreviewUrl` is the only place an address is made from them, and it makes Drive's preview page.
- **The reader** (`document-reader.tsx`, Android) is a WebView kept on that page by `isAllowedDocumentRequest`, the same way the player is kept on its page: the top frame may show only the preview (a Doc's preview is two pages: on a phone Google sends it on to `/mobilebasic`); new windows are off; `originWhitelist` stays `['*']`. Drive's "open in a new window" button, "Use the app", links inside the file and sign-in pages are all refused. The WebView **cannot download**: the app's own native module (`modules/mcc-webview-guard`, called through `lib/platform/webview-guard.ts`) removes its download listener before the document's address is given to it, and the reader shows nothing if that cannot be confirmed. This is not optional: a page can start a download with no navigation to refuse (Slides' own "Download as PDF"). Every page the WebView starts is checked again as it arrives, because Android goes ahead by itself when the app's answer is slow. `usePreventScreenCapture` marks the window secure while the reader is open (no screenshot, no recording, blank in recents), and a small script switches off selecting and copying. The same script lets two fingers **zoom** the page: Drive's preview tells a phone it cannot be zoomed (`user-scalable=0`), so the script rewrites that line, and then makes the page lay itself out once, because a page that is standing still (a short Doc) does not take the new line up otherwise.
- **The website shows no document** (`document-reader.web.tsx`): a browser cannot stop a screenshot, and shows any page's address to whoever looks. Staff get the link to the file in Drive.
- **What the app cannot do:** stop a download made outside the app by someone who has the link. The row a student's app reads holds the Drive id, and a signed-in student can read that row with any tool. Drive's own setting ("viewers cannot download, print or copy") is the lock, and only the file's owner can set it; the admin form says so each time. ADM-27 is the check that would warn when it is not set.
- **"Per centre" is a way to sort.** A document is for one branch or for every branch. Profiles hold no branch, so row-level security gives a signed-in student every document that is switched on; the app shows the branch the student chose, which is kept on the phone (`lib/my-centre.ts`) and never sent anywhere. STU-25 is the real lock.

## Modules

| Layer          | Path                  | Depends on                                  | Notes                                                                                                                         |
| -------------- | --------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Domain         | `packages/shared`     | Zod only                                    | Types, form schemas, mappers, YouTube parsing, navigation policy, test status, import and the leave watch, dates, money, CSV. |
| Routes         | `apps/mobile/src/app` | features                                    | Thin: each route renders one feature screen. Access gate in `_layout.tsx`.                                                    |
| App shell      | `src/app-shell`       | features, lib, ui                           | Providers (query cache, auth, navigation theme), fonts, the three navigation bars, setup screen.                              |
| Features       | `src/features/*`      | lib, ui, shared, other features' `index.ts` | auth, profile, catalog, player, notes, tests, comments, notifications, contact, home, site, legal, admin.                     |
| Infrastructure | `src/lib`             | shared                                      | env, Supabase client, data helpers, query client and persistence, routes, page titles, platform helpers.                      |
| Design system  | `src/ui`              | shared (types and formatters)               | Tokens and components. See [design-system.md](design-system.md).                                                              |

### Module boundaries

ESLint enforces these (`eslint.config.mjs`):

- A feature is imported only through its `index.ts` (`@/features/catalog`, never `@/features/catalog/api`).
- `ui/` imports neither features nor `lib/`; `lib/` imports neither features nor `ui/`.
- `@mcc/shared` imports no React, Expo, Supabase or TanStack code, so it runs anywhere.
- `import/no-cycle` forbids circular imports.

Feature dependencies flow one way:

```
auth    ◀─ profile ◀─ home
auth    ◀─ tests, catalog, site, legal, admin   (who is signed in, and whether they are staff)
tests   ◀─ catalog ◀─ profile, player, notes, home, site, admin
notifications ◀─ comments ◀─ player, tests, admin   (the bell; doubts under videos and tests)
contact ◀─ profile, home, site, legal, admin
site    ◀─ legal        (the public website; only routes and the legal pages use it)
```

`admin` depends on everything it edits; nothing depends on `admin`.

### Inside a feature

```
features/<name>/
  index.ts          public API
  api.ts            data access: Supabase queries → domain models (via @mcc/shared mappers)
  hooks.ts          React Query hooks and query keys
  components/       one component per file
  screens/          composition of components and hooks
```

The admin feature has one folder per area (`courses/`, `sections/`, `lessons/`, `tests/`, `test-series/`, `comments/`, `people/`, `home-content/`, `library/`, `dashboard/`, `shared/`), each following the same shape.

## Data flow

- **Reads**: hooks call `api.ts`, which runs typed Supabase queries through `run()` (throws `AppError`) and maps rows with `@mcc/shared` mappers. Course detail is two round trips: the nested course tree, then the notes PDFs its videos point to.
- **Writes**: mutations call `api.ts`; on success they invalidate the query keys of what staff see and what students see (`useRefreshContent`, `useRefreshTests`) so edits show at once.
- **Ordering**: positions are changed only by database functions that lock the parent row and keep positions gap-free.
- **Tests**: the clock, the one-attempt rule and marking are in the database; the app shows them. A test can also count the times a student leaves it: the app reports each leave and return, the database counts and submits. See [tests.md](tests.md).
- **Comments and the bell**: read and written only through database functions, which add authors' names and check every rule; notifications are rows made by triggers, and the bell asks for the unread count every minute. See [comments.md](comments.md).
- **Offline**: successful `catalog` queries are persisted on the phone for a week (expo-sqlite key-value store); PDFs are cached by react-native-pdf. Admin data, profiles, test results, comments and notifications are never persisted.
- **Errors**: one vocabulary of codes (`packages/shared/src/errors.ts`) across database (`mcc:<code>`), edge functions (`{ error: { code } }`) and UI.

## Access gate

`src/app/_layout.tsx` derives one state from the session, the profile and the staff row (`useAccess`):

| State         | On the phone                                                                                   | On the website                                                      |
| ------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| loading       | splash                                                                                         | the M mark                                                          |
| signed-out    | sign-in                                                                                        | the public pages: home, courses, a course's outline, tests, contact |
| needs-profile | complete-profile                                                                               | complete-profile                                                    |
| ready         | tabs, course, lesson, notes, tests, a comment thread, notifications; plus `manage/*` for staff | the same                                                            |

Privacy policy and account-deletion pages are always reachable (Google Play needs public URLs). The same rules are enforced again by row-level security: what a signed-out visitor can read is exactly what the `anon` policies and the `public_*` functions allow, and a student who has not saved the form with a mobile number gets no lessons and cannot start a test (`private.can_learn`; [data-model.md](data-model.md)). The app's gate asks for the same thing: a completed profile with a number, or a staff row.

One set of routes serves both a visitor and someone signed in: `/`, `/courses`, `/tests`, `/contact` and `/course/<id>` render the public page or the app screen by state (`useIsSignedIn`). The public pages live in `features/site`.

## The website

- A single-page app (`web.output: 'single'`): the host serves `public/index.html` for every address (`vercel.json`). The page shows the M mark until the bundle has loaded.
- Each page sets its browser title and description when it is in view (`lib/page-title.tsx`, Expo Router's `Head`).
- Pre-rendering the public pages to HTML at build time (for search engines and slow phones) is not done; see backlog WEB-06 and [ADR 0008](../adr/0008-public-website-in-the-same-app.md).

## Platform splits

Files with a `.web.tsx`/`.web.ts` twin: `lesson-player` (plain iframe on the web), `pdf-viewer` (browser viewer), `google-sign-in` (OAuth redirect), `auth-storage`, `confirm`, `save-text-file`, `query-persister`.
