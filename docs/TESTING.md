# Testing

## Automated (run by `pnpm check` and CI)

| Layer          | Tool                      | Where                                                           | Covers                                                                                                                                                                                                                                                                                                        |
| -------------- | ------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Domain         | Vitest                    | `packages/shared/src/**/*.test.ts`                              | YouTube link parsing, durations, player navigation policy, rupee formatting, phone numbers, CSV (incl. formula injection), catalog mapping and lesson order, form schemas, error codes, edge-function parser parity, test phases and grouping, pass marks, the pasted-questions parser, date and time wording |
| Database       | SQL on throwaway Postgres | `supabase/tests/*.test.sql` via `pnpm db:verify`                | Row-level security for students, staff, owner and visitors who have not signed in; staff management and last-owner protection; ordering functions; storage policies; data constraints; taking a test (window, deadline, late attempts, time over, scores, rank, review); managing questions; the demo seed    |
| Edge functions | `deno check`              | `pnpm functions:check`                                          | Types of every function against its imports. Their plain TypeScript in `supabase/functions/_shared` (YouTube, Cloudinary, the AI prompt, live state, Firebase signing and sending) is unit-tested from `packages/shared`                                                                                      |
| App            | `tsc`, ESLint             | `pnpm typecheck`, `pnpm lint`                                   | Types against generated database types; module boundaries; hooks rules                                                                                                                                                                                                                                        |
| Bundles        | Expo export               | `pnpm build:web` (CI); `expo export --platform android` locally | Every import and platform twin resolves                                                                                                                                                                                                                                                                       |

## Definition of done

- `pnpm check` passes.
- New SQL objects have row-level security and tests in `supabase/tests`.
- New pure logic has unit tests in `packages/shared`.
- New or changed screens were looked at in light and dark, at a phone's width and on a wide screen (the dev bypass makes this possible without a backend; `visitor` shows the public website).
- Player, upload, sign-in or test-taking changes: the relevant manual checks below were run on a phone.

## Manual checks on a real phone (each release)

### Updating over the last build

The phone keeps course content between updates, so a fresh install hides problems that students
updating from the Play Store will meet (build 5 closed on opening any course this way).

- [ ] Install the new build over the previous one, without clearing its data or uninstalling.
- [ ] Open the home page, the courses list and a course that was opened on the previous build.
- [ ] Changed a shape in `packages/shared/src/catalog/types.ts`? `CATALOG_CACHE_VERSION` went up.

### Progress and Continue

- [ ] Play a video for a minute, leave it, open it again: it starts a few seconds before where you left it, and says so under the title.
- [ ] Watch a video to the end (or past nine tenths): it shows Watched in the course; the course page says how many videos are watched.
- [ ] Open a PDF: it shows Opened. The home page's Continue learning offers the next video of the course you used last.
- [ ] Admin → Students: the student shows last active and counts; tapping them shows each course's progress, recent lessons and test scores.
- [ ] Half-watch a video: back on Home and All courses, that course's card shows a bar and "N% complete"; it moves again after the next video.
- [ ] The playing video stands out in the list under the player (darkened picture, "Playing", a blue bar on its left), and the list says "Playing video N of M".
- [ ] Admin: on a student's page, Delete this student's account, confirm: they leave the Students list. Try it on a staff member's account: refused.
- [ ] Profile: Delete my account is at the bottom and asks twice.

### Day by day (Admin → Students)

- [ ] Watch a video for two minutes on a phone, open a PDF, then on the website open Admin → Students: you are counted under Seen today and Studied today, your row says "Studied today", and today's square is green.
- [ ] Open your page: Day by day shows today with about 2 min watched, the video with its minutes and the PDF as opened. Skipping ahead in a video does not add minutes.
- [ ] Open the app without studying on another account: that student shows "Opened today" in marigold.
- [ ] The Closed test card counts students (not staff) and, from the 12th, the day of 14 and the date to apply.

### Coming soon

- [ ] Admin: switch Coming soon on for a published course. Students and a visitor see its card marked Coming soon; its page says Coming soon and shows no videos, notes or outline.
- [ ] Staff still see what is inside it. Switch Coming soon off: students can open it.

### No-exit checklist (player)

Play a video, then try each of these. Nothing may open YouTube, Chrome or another app:

- [ ] Tap the YouTube logo, the video title and the channel picture.
- [ ] Let a video end; tap the end-screen suggestions if they appear before the Up next card.
- [ ] Tap an ad and its "Visit advertiser" button, if YouTube shows one.
- [ ] Long-press inside the player.
- [ ] Enter full screen; the phone turns sideways; exit full screen; it returns to portrait.
- [ ] Play next video from the Up next card and from "Next video".

### Content flow

- [ ] Admin: create a course, add a new unit, paste a playlist link, untick one video, add the rest.
- [ ] Admin: a video with embedding switched off is flagged and left unticked.
- [ ] Admin: upload a unit PDF; attach a notes PDF to a video; reorder lessons; remove one.
- [ ] Student (another phone): the published course appears after pull-to-refresh; drafts do not.
- [ ] Student: open the notes, go offline, close the app, reopen the course and the same notes.
- [ ] Student: delete account; signing in again shows the profile form.

### Tests

Use two phones (or a phone and the website): one signed in as staff, one as a student.

- [ ] Admin: create a test that opens in two minutes and closes in ten, 3 minutes allowed. Add one question by hand and paste three more. Switch on "Show to students".
- [ ] Student: the test is under "Coming up" and cannot be started. When it opens, start it; the clock runs down from 3:00.
- [ ] Student: answer two questions, close the app, open it again: "Continue test" is there, the answers are still chosen and the clock did not stop.
- [ ] Student: switch to aeroplane mode, answer a question (it says not saved yet), switch back and submit: the answer counted.
- [ ] Student: on a second test, let the clock reach zero without submitting: the test closes itself and shows a score.
- [ ] Student: the score shows at once; the rank and "See the answers" appear only after the test's closing time.
- [ ] Admin: Results lists the student with the right score; download the list; open the student's answers.
- [ ] Second student who did not take it: after closing time it says missed. Admin switches on "Let students who missed it take it later": the student can now take it and the result is marked late.
- [ ] Admin: "Let this student take the test again" removes the attempt; the student can start afresh.
- [ ] Set the phone's clock ten minutes wrong and open a running test: the time left still matches the other phone.

### Pictures

Needs the Cloudinary and Cloudflare secrets set and the three picture functions deployed (`pnpm images:verify` checks the keys first).

- [ ] Admin, on a phone: New course → type a name → **Make one with AI** → **Make 4 pictures**. Four pictures arrive one by one; none has writing on it. Choose one, **Use this picture**, **Create course**: the course opens with that cover.
- [ ] Admin: on the same course, **Upload a picture** from the gallery: the cover changes, and the old picture is gone from the Cloudinary folder `mishra-computer-centre/courses`.
- [ ] Admin: **Remove picture**: the coloured panel with the course's short name comes back.
- [ ] Admin, on the website: upload a tall photo as a cover: the card shows its middle, cropped to 16:9, not squashed.
- [ ] Student: the new cover shows on the course card and the course page, also after closing and reopening the app without internet.
- [ ] A course whose picture was uploaded before Cloudinary still shows it.

### Courses, units, lessons and chapters

- [ ] Admin: build ADCA from the courses DCA and DDTP; in DCA a unit with a lesson holding a chapter with two videos and a PDF; a video straight in a unit; a test in a chapter.
- [ ] Admin: try to put a unit inside a chapter, or ADCA inside DCA: each is refused with a plain message. Change a group's level when it would break the order: refused.
- [ ] Student: ADCA shows DCA and DDTP in order; open a chapter two levels down; the breadcrumb leads back up.
- [ ] Student: Notes tab on a unit lists every PDF below it, including notes attached to videos, under the chapter they sit in. Tests tab lists the chapter's test.
- [ ] Student: finishing the last video of a chapter offers the first video of the next chapter.
- [ ] A phone with the build from before this change still shows every course, each unit with all its videos and PDFs.

### Home notices

- [ ] Admin → Home notices → **Today's class**: the form opens with the heading filled in and "Take it down by itself" on, set to tonight. Type a message: the notice at the top of the form follows each letter. **Put it on Home**.
- [ ] Student, on another phone: open the app. The notice is inside the greeting, above the next test. Pull down to refresh is not needed: bring the app back from the background and a new notice is there within a minute.
- [ ] Admin → **Update the app**: save it. In the Android app it shows with an **Update the app** button, which opens the app's page on the Play Store. On the website it does not show at all.
- [ ] Write a third and a fourth notice. Home shows three; the fourth card in the admin's list says "Not on Home: only the first 3 show". Move it up with the arrow: it shows, and another takes its place in the list's warning.
- [ ] Switch a notice off: it leaves Home at the student's next refresh, and stays in the admin's list as "Off".
- [ ] A notice with **A course**: its button opens that course. Make the course a draft: the student sees the notice without the button.
- [ ] A notice with **A web link**: the form refuses an address that does not start with `https://`. Saved, its button opens the phone's browser.
- [ ] A notice whose end time has passed is gone from Home without a refresh (wait for the minute to pass with Home open).
- [ ] While a test is open or being taken, the test card is above the notices; otherwise below them.
- [ ] A phone with build 12 or older shows Home without notices and without a banner.

### Colours

- [ ] Admin: edit a course, choose a **Background colour**, save. The course's card on Home and Courses has that colour; with no picture, its cover has it too. Choose **None**: the card is plain again.
- [ ] Admin: open a unit, a lesson and a chapter and give each a colour. On the course page each has its colour: a closed unit is a coloured panel, a lesson or chapter inside an open unit is a coloured line, and each one's own page opens on a coloured heading.
- [ ] Admin → Add → **New lesson**: choose a colour in the sheet before creating. The new lesson has it.
- [ ] Each of the eight colours, in the phone's light and dark look: the name and the line under it are easy to read on every one.
- [ ] The public website (signed out): a course's outline shows the same colours.
- [ ] A phone with build 12 or older opens the same course with no colours and no error.
- [ ] **Title colour**: give a course, a unit and a chapter a title colour (one with a background colour, one without). The name shows in it on the card, the course page, the panel, the line inside a unit, the part's own page and the website's outline, light and dark. **None** brings the ordinary colour back.

### Home (only what is happening now)

- [ ] Signed in as a student, Home shows from the top: the greeting, a live class if one is on, the test being taken, the notices, the centre's newest messages, the next test; then the other open tests and Continue learning. No courses, no documents, no Call or WhatsApp keys.
- [ ] The Courses tab ends with **Documents** (asked once which centre is yours); a document opens as before. The Contact tab still has Call, WhatsApp and every branch.
- [ ] On a wide screen (the website), the same, with the next test beside the greeting.

### A time for each question

- [ ] Admin → Tests → a test → **Time for each question: 30 seconds**. The minutes box goes; the line under it says how long the test takes with its questions. Save. The admin list marks it "30 seconds a question".
- [ ] Student: the test's page says "30 seconds a question", and "Before you start" explains one question at a time and no going back.
- [ ] Start it. One question shows, with its own clock in the header (amber at 10 seconds, red at 5). There is no list of questions and no Previous.
- [ ] Choose an answer and press **Next question**: the next one comes with 30 seconds. Let one run out without pressing: the next one comes by itself, and an answer chosen in its last second counts (check the review afterwards).
- [ ] Switch the phone to aeroplane mode for a minute in the middle, then back: the test is on the question the clock has reached, not the one left on screen. Closing the app and opening the test again does the same.
- [ ] On the last question the key says **Submit test**; pressing it shows the result. Letting the last question run out submits by itself ("Time is up").
- [ ] With "If a student leaves the test: Warn once" as well, leaving warns once and the second time submits, as on any test.
- [ ] A phone with the previous build: pressing Start on the timed test says something went wrong and starts nothing; after updating, the test starts with the full time.
- [ ] The results, the student's answers and the review are as for any test.

### Messages from the centre

- [ ] Admin → **Messages**: write a heading and a few lines, **Send to all students**, confirm. Before Firebase is set up: "Sent to the app", and the list says "In the bell only: not sent to phones".
- [ ] Student: the bell's number goes up within a minute; the bell lists the message under **From the centre**, above the comments. Home shows it on the stage, marked new. Opening it shows it in full and reads it (the bell's number goes down). **Mark all as read** reads messages too.
- [ ] Three days later it is no longer on Home, and still in the bell.
- [ ] Delete it in Admin → Messages: it leaves the bell and Home.
- [ ] With Firebase set up (OPS-13) and the new build: the first time a student opens the app signed in, Android asks to allow notifications. Allow. Send a message: it arrives as a notification with the app closed, and in the app's list as "Sent to 1 phone". Pressing the notification opens the message. With the app open, the bell's number goes up at once.
- [ ] Sign out on that phone, send another: it does not arrive there. Refuse notifications on a second phone: the message is still in that student's bell.

### The keyboard

On a small phone if you have one (a 5-inch screen), with the phone's usual keyboard and once with a Hindi keyboard, which is taller.

- [ ] Admin → New course: scroll so that **About this course** is at the bottom of the screen and tap it. The page moves up: the box is above the keys and what you type shows.
- [ ] Admin → New test: tap **Instructions**; the same.
- [ ] Admin → a test → **Add a question**: tap **Option C**. The sheet stands on the keyboard; its heading stays in place and the options scroll under it. Scroll to **Save**: it can be reached without closing the keyboard.
- [ ] Admin → Centre details → **Add a centre**: tap **Google Maps link**. The box is in view; scroll inside the sheet to reach **Add centre**.
- [ ] A comment under a video: tap the comment box. It stays above the keys.
- [ ] Close the keyboard (the back key): the page and the sheet go back to where they were, with no gap left at the bottom.

### Video: zoom, full screen, stars, screen on

- [ ] A video starts by itself when its page opens, where it was left
- [ ] **+** zooms (1.5×, 2× … 4×) and **−** comes back; the amount shows between the keys
- [ ] Zoomed: a finger drags the picture and it stops at its edges; two fingers pinch it bigger and smaller; a pinch back to nearly 1× returns to the whole picture; a tap pauses, another tap plays
- [ ] At 1×, two fingers on the video pinch it bigger, towards where the fingers are, and the video neither pauses nor shows YouTube's buttons because of it; the same in full screen
- [ ] At 1×, two fingers that touch the video and lift without moving do nothing; one finger on the video and the other below it does not zoom
- [ ] At 1× YouTube's own buttons (pause, the time bar, settings) work as before; there is no YouTube full-screen button
- [ ] The full-screen key turns the picture sideways and fills the screen; the keys stand down the right-hand side and cover none of the video; zoom works there
- [ ] Going to and from full screen does not start the video again
- [ ] In full screen the whole picture shows, with YouTube's time bar at the bottom; drag the time bar and tap it: the video plays on from the new place
- [ ] Let a video end, open its notes, come back: it has not started again
- [ ] The phone's Back key leaves full screen first, the lesson second; after leaving, the app is upright again on every screen
- [ ] Leave a video playing without touching the phone for longer than its screen timeout: the screen stays on. Pause it: the screen may switch off as usual
- [ ] Open the notes (or a comment) from a playing video: the sound stops; come back: it carries on
- [ ] Give a video four stars: they light at once, the line says "You gave 4 stars"; on a second phone the average and count include them; change them and the count does not grow
- [ ] Admin → Library shows "★ 4.0 from 1" on that video
- [ ] The no-exit checklist below, again: zoomed, and in full screen

### Lessons, notes and tests on their own tabs

- [ ] A course's Lessons tab lists videos only, inside their units; the same unit's PDFs are on Notes and its tests on Tests
- [ ] A unit that holds only notes or tests says so on the Lessons tab, and its page shows them on their tabs
- [ ] The list under a playing video has videos and smaller groups only

### Live classes

- [ ] On YouTube, schedule a stream for ten minutes from now; add its link to a unit: the form says "Live class · Starts in 10 minutes"
- [ ] Home (a student's phone) shows it with its time; the unit's list marks it
- [ ] Start the stream: within about two minutes Home shows the LIVE card without being touched; **Watch live** plays it inside the app at the live moment
- [ ] Stop the stream: within about two minutes the card is gone; the video is in the unit as an ordinary video, with a length
- [ ] A stream in a draft course is not on Home
- [ ] If the embedded player says the video cannot be played: the channel needs "advanced features" on YouTube (PLAN, section 17)

### Documents

- [ ] Admin → Documents → Add: a folder link is refused with a reason; a file link says "Found: File on Drive"; a Doc, Sheet and Slides link each say what they are
- [ ] A student's Home lists it; asked once "Which centre is yours?" when some documents are for one branch
- [ ] It opens inside the app: a PDF, a Google Doc, a Sheet
- [ ] Two fingers zoom each of them (a PDF, a Doc, a Sheet, Slides), one finger then moves around the zoomed page and still scrolls the document, and a pinch in brings the whole page back
- [ ] A Google Slides document: its own menu (⋮ → More) offers "Download as PDF" and "Download as PPTX"; pressing each does nothing, and the phone's Downloads folder stays empty
- [ ] In the reader: Drive's "open in a new window" button does nothing; "Use the app" on a Doc does nothing; a link inside the file does nothing; nothing can be selected or copied
- [ ] A screenshot of the reader is refused by the phone (or comes out black), and a screen recording shows black; the recent-apps list shows it blank
- [ ] A file that is not shared with "Anyone with the link" says so, instead of showing a sign-in page; a file deleted from Drive says that
- [ ] Hide a document in the admin list: it leaves students' phones
- [ ] On the website a document says "Read this in the app"; staff get the link to Drive

### Leaving a test

Needs a student phone with the new build, a browser, and a staff account. Make three short tests, one for each choice of **If a student leaves the test**. See [tests.md](architecture/tests.md), "Leaving a test".

- [ ] The test's page, before starting: "Before you start" states the rule, and the question before the clock starts repeats it. A test set to **Nothing** says neither.
- [ ] **Warn once**, on the phone: start, press Home, come back. A sheet says you left once; the line on the screen now says the next leave submits the test. Press Home again and come back: "You left the test", then the result with **Submitted because you left the test**. The answers chosen before leaving are marked.
- [ ] **Submit it**, on the phone: start, open the recent-apps screen and come back: the test is over, with the same notice.
- [ ] During a watched test: pull down the notification shade, open "All questions", press Submit and cancel: none of these counts. Leave the phone alone for longer than its screen timeout: the screen stays on.
- [ ] During a watched test there is no **Leave for now**, and the Back button asks to submit the test.
- [ ] Double-tap **Start test** or **Continue test** as fast as you can: one test screen opens, and no leave is counted.
- [ ] On a phone with gesture navigation: start a swipe up from the bottom edge and bring it back down without letting go at the top: it does not count. Finishing the swipe does.
- [ ] Press **Submit**, confirm, and press Home at once: the test is submitted and the results show no leave.
- [ ] On a slow connection (or with the network throttled), press **Submit**, confirm, and swipe the app away before it finishes. If the test did not get submitted, open the app and continue it: no leave is counted, and no warning shows.
- [ ] Staff switch **Show to students** off while a student is in a watched test: the student sees that the test is not available, and the results show no leave for them.
- [ ] A test with retakes and a leaving rule: leave once, come back, submit, and press **Take the test again** straight away: the new attempt opens and stays open.
- [ ] Lock the phone with the power button during a watched test: it counts as leaving.
- [ ] Aeroplane mode on, leave and come back (**Submit it**): "You left the test" shows at once and stays; aeroplane mode off: within a few seconds the test is submitted and the result opens.
- [ ] Swipe the app away during a **Warn once** test and open it again: the test's page says the test is running; **Continue test** opens it with the warning. Do it a second time: the test is submitted.
- [ ] Website: during a watched test switch to another tab and back (warning, then submitted the second time); closing or reloading the tab asks "Leave site?" first, and counts as leaving when you come back.
- [ ] Website: the browser's Back button during a watched test, then Forward: one leave, with the warning; it never counts twice.
- [ ] A test set to **Nothing**: Home and back any number of times; **Leave for now** is there; the results show no marks about leaving.
- [ ] A phone with the build from before this change takes a watched test: nothing stops it, and the results say **Not watched: older app**.
- [ ] Staff, the results of the watched tests: the number of students who left; **Left once**, **Submitted for leaving** and **Not watched: older app** on the right rows; a student's page says how many times and for how long; the downloaded file has Leaving, Times left and Time away.
- [ ] Staff: **Let this student take the test again** on a test that was submitted for leaving: the student can start afresh, with no leaves counted.
- [ ] Staff change a test from **Warn once** to **Submit it** while a student is taking it: that student still gets their warning; a student who starts afterwards does not.

### Comments and the bell

Needs two student phones (or a phone and a browser) and a staff account. See [comments.md](architecture/comments.md).

- [ ] Student A, under a video: **Ask a doubt or comment** shows the comment rules the first time; agree, and the comment posts. It never asks again, also on another phone.
- [ ] Student B sees A's comment with A's full name, and replies. A's bell shows 1; pressing the notification opens the thread with B's reply picked out, and the bell goes back to 0.
- [ ] Staff: Admin → Comments shows A's thread under **To answer**. Reply: it carries a "Centre" badge; A and B are both notified, a third student is not.
- [ ] Student A ticks **Ask the teacher privately**: B does not see it anywhere; staff see it marked Private and reply; only A is notified.
- [ ] Three students report one comment: it disappears for everyone but its author (who sees it marked hidden) and staff. Staff restore it from the three dots; more reports do not hide it again.
- [ ] Student B: three dots → **Hide this person's comments** on A's comment: A's comments are gone for B; **Hidden people** under the comments brings them back.
- [ ] Staff: pin a comment (it moves to the top with a Pinned badge), hide one, delete one with replies.
- [ ] A test that is open: the page says comments open when it closes. After it closes, students can comment. With late attempts on, a student who has not taken it still cannot.
- [ ] Write 10 comments quickly as a student: the 11th is refused with a plain message.
- [ ] On a phone: typing a reply keeps the box above the keyboard; the three-dots sheet opens and closes; the bell is in every tab's header.
- [ ] Not signed in on the website: no comments anywhere, and `/notifications` asks to sign in.

### Light and motion

- [ ] On a low-end Android phone: Home scrolls smoothly while the stage's lights drift; the sign-in keyboard types without stutter; answering a question in a test is instant.
- [ ] Switch on "Remove animations" (Android) or "Reduce motion" (browser): nothing moves by itself, the headline stands written, numbers show at once, and everything still works.
- [ ] Both themes: the stage, lit keys and glass panels are readable in light and in dark.
- [ ] Open a course from Home and come back: the stage's lights and the keyboard carry on (they pause while another screen is in front).

### Website

- [ ] Not signed in: home, Courses, a course's outline, Tests and Contact open; nothing plays and no lesson link works without signing in.
- [ ] `/privacy` and `/delete-account` open without signing in, in a private window, on a phone.
- [ ] Sign in on the website as a student: the same courses, lessons and tests as in the app.
- [ ] Sign in as staff: the Admin tab is there; a student who types `/admin` or `/manage/tests` is sent home.
- [ ] Sign in as staff: Courses has a "For staff" box with **New course** and shows drafts marked as drafts; Tests has **New test** and **Manage tests**. Sign in as a student: neither box is there, and no draft is listed.
