# Mishra Ji Computer Centre App — Plan

Prepared for Mishra Ji Computer Centre · 24 October 2026

## 1. Summary

We will build a free Android app for Mishra Ji Computer Centre. Students watch the centre's YouTube lessons and read PDF notes without ever leaving the app.

You control everything. You create courses, add units, paste YouTube links and upload PDFs, from your phone or a computer. Students see each change straight away, with no app update.

Anyone can install the app and sign in with Google. It is free now, and paid courses can be switched on later without rebuilding the app.

Everything is in your name: the Play Store listing, the student data and all accounts. The only cost to launch is the $25 Play Store fee, paid once.

## 2. What students will see

1. **Sign in** with one tap using their Google account.
2. **One-time form:** phone number, the course they are interested in, and village or city.
3. **Home:** banner slider, course cards and newly added lessons. (The banners were replaced by notices on 6 December 2026: section 16.)
4. **Courses:** every course card shows **₹0**, the original price crossed out (for example ~~₹14,999~~) and **100% OFF**.
5. **Course page:** picture, short description, "About this course" points (duration, support timings, certificate), then the units: _Unit 1 – Fundamentals of Computer_, _Unit 2 – …_
6. **Video screen:** the video plays inside the app. Below it are the unit's other lessons and the notes PDF. The next video starts by itself.
7. **PDF notes** open inside the app and work without internet after the first open.
8. **Contact:** call, WhatsApp, map and timings. You can change these details any time.
9. **Profile:** edit details, share the app, delete account, log out.

No button anywhere in the app opens YouTube or the browser.

## 3. What you can do (admin panel)

The admin panel works in two places: an **Admin tab inside the app**, which only you and your staff see, and a **website** for when you are on a computer.

- **Courses:** create, edit, publish or hide, and reorder. Each course has a picture, description, duration, the original price to show crossed out, and "About this course" points.
- **Units:** add a new unit to a course, or add a unit you already made for another course.
- **Videos:** paste one YouTube video link, or paste a playlist link to add all its videos in one go. The title and thumbnail fill in automatically.
- **PDFs:** upload notes for a whole unit, or attach a PDF to one video.
- **Warnings:** the app tells you if a YouTube video cannot play in apps (embedding switched off, or the video is Private).
- **Home banners and contact details:** change them any time. (Since 6 December 2026: Home notices, section 16.)
- **Students:** see everyone who signed up (name, email, phone, course of interest) and download the list for Excel from the website.
- **Staff:** add or remove people who can upload content. Only you can do this.

## 4. How courses are organised

Every course is made of units, and every unit holds YouTube videos and PDF notes. A unit is made once and can be added to any number of courses.

```
ADCA -----------+
DCA ------------+-->  MS Word unit (made once)
Basic Computer -+       |
                        +-- Video 1  (YouTube link, plays in the app)
                        |     +-- Notes PDF for this video    <- topic-wise
                        +-- Video 2
                        +-- Unit notes PDF                    <- unit-wise
```

- If you edit the MS Word unit, ADCA, DCA and Basic Computer all show the change.
- Unit numbers follow each course's own order, so MS Word can be Unit 4 in ADCA and Unit 2 in Basic Computer.
- A single video or PDF can also sit in more than one unit.

## 5. What we learned from STP Computer Education

We studied the STP Computer Education app (1 lakh+ downloads), including its code. Its look is worth copying; how it works underneath is not.

|                          | STP Computer Education                             | Our app                                                                 |
| ------------------------ | -------------------------------------------------- | ----------------------------------------------------------------------- |
| Where videos play        | Opens the YouTube app                              | Inside the app, always                                                  |
| Adding a course or video | Their developer must release a new app version     | You add it from the admin panel; live at once                           |
| PDF notes                | Opens their website in the browser                 | Opens inside the app, in the same unit as the videos                    |
| Login                    | None                                               | Google sign-in; you get each student's phone number and course interest |
| Shared units             | The same playlist link copied into up to 5 courses | A unit made once and added to any course                                |
| Ads                      | Google banner and full-screen ads                  | None                                                                    |

What we copy from STP:

- Course cards showing ₹0, the crossed-out original price and "100% OFF".
- "About this course" points on each course page.
- Unit names like "Unit 1 – Fundamentals of Computer".
- Home banners and a Contact tab.
- Later: a gallery of certified students, and topic quizzes with a typing test.

Sources: [STP on Google Play](https://play.google.com/store/apps/details?id=com.stp_amit.stp_computer_education), [STP website](https://www.stpcomputereducation.com), and the app's own code (version 6.0).

## 6. Costs

| Item                                    | Cost                       | Notes                                                |
| --------------------------------------- | -------------------------- | ---------------------------------------------------- |
| Google Play developer account           | $25, once                  | Paid by a card that works for international payments |
| Supabase (database, login, PDF storage) | Free                       | Free plan: 1 GB of files, 5 GB of downloads a month  |
| Expo (builds the app)                   | Free                       | Free plan has a monthly build limit                  |
| Admin website hosting                   | Free                       |                                                      |
| YouTube video details and playlists     | Free                       | Within Google's free daily limit                     |
| Building the app                        | Free                       | Built within the family                              |
| If the app grows beyond the free plan   | $25 a month (Supabase Pro) | Only needed once usage passes the free limits        |

## 7. Build steps and launch

1. **Accounts (you, start now).** Play Store account, Supabase, Google Cloud and Expo, all on the centre's Gmail. Google's identity check for the Play account can take a few days.
2. **Foundation.** App skeleton, database and Google sign-in.
3. **Admin panel.** Courses, units, videos, PDFs, banners, contact details, students list and the admin website.
4. **Student app.** Home, courses, video player, PDF viewer, contact and profile.
5. **Testing.** At least 12 students install a test version and use it for 14 days. Google requires this for new personal Play accounts.
6. **Launch** on the Play Store.

Dates will be fixed once your course list, videos and accounts are ready.

**Ready to launch when:**

- [ ] You can create ADCA with its units, add a playlist to a unit, attach a PDF and publish it, and students see it at once.
- [ ] No tap anywhere opens YouTube or the browser.
- [ ] PDFs open in the app and work offline after the first open.
- [ ] Every signup appears in your Students list with name, email, phone and course of interest.
- [ ] The app runs well on a cheap, older Android phone on slow internet.

## 8. What I need from you

**Accounts**

- [ ] A new Gmail ID only for the centre. It will own everything.
- [ ] A Play Store developer account ($25). A personal account needs your ID proof; an organisation account needs a D-U-N-S number and suits only a registered business.
- [ ] Gmail IDs of staff who will upload content.
- [ ] 12 or more students with Android phones and Gmail, for 14 days of testing.

**Courses and content**

- [ ] Full course list. For each: duration, a 2–3 line description, and the original price to show crossed out.
- [ ] Units of each course in teaching order, and which units are common to several courses.
- [ ] YouTube channel link. Videos must be Public or Unlisted, with embedding left on.
- [ ] Which PDF notes are ready, and which unit or video each belongs to.
- [ ] Who will add videos and PDFs every week.

**Branding and contact**

- [ ] App name, a high-quality logo, and preferred colours.
- [ ] Phone, WhatsApp, email, full address, Google Maps link and timings.
- [ ] 4–5 photos of the centre, classroom and computers for the Play Store page.

**Decisions**

- [ ] What else to ask at signup besides phone and course (village or city, qualification, age).
- [ ] App language: Hindi, English or both.
- [ ] Target launch date, for example the start of a new batch.

## 9. Later phases

**After launch**

- Notification to students when a new lesson is added.
- "Continue watching" and progress tracking.
- Search, and a Hindi/English switch.
- A gallery of certified students.
- Topic quizzes and a typing test.

**Paid courses (when you decide)**

- Mark chosen courses as paid; only enrolled students can open them.
- Collect payment in a way that follows Google Play's billing rules.
- Move paid videos off YouTube to private video hosting, because anyone with an Unlisted link can watch it.
- Allow one phone per account and block screenshots.

## 10. Things to know

- **YouTube logo:** it stays visible in the player, but tapping it does nothing. YouTube's terms discourage blocking parts of its player, so there is a small risk.
- **YouTube ads:** YouTube can show its own ads on videos, including inside the app. We cannot turn these off.
- **Unlisted is not private:** anyone with the link can watch the video on YouTube. That is fine while courses are free.
- **Free plan limits:** about 5 GB of PDF downloads a month. PDFs are saved on the phone after the first open, which keeps usage low.
- **Play Store rules:** a privacy policy, a Data safety form and an account deletion option are required. All three are part of the plan.

## 11. Update, 28 November 2026

Four things were added after this plan was agreed. Nothing above was taken away.

**A website anyone can open.** The website used to show only a sign-in screen. It now has public pages: a home page with your courses, the outline of each course, a Tests page, your contact details, the privacy policy and a page that explains how to delete an account. Google Play asks for the last two; their addresses are `https://<your website>/privacy` and `https://<your website>/delete-account`. Students can also sign in on the website and use it exactly like the app. Videos and notes still need sign-in.

**Tests.** In Admin → Tests you create a test: its name, when it opens and closes, how many minutes students get, and the questions (typed one by one, or pasted from Word or WhatsApp in one go). Students take it in the new Tests tab.

- A student can start any time between the opening and closing time. They get the minutes you set, or until the closing time if that comes first.
- Each student takes a test once. They see their score at once.
- After the test closes, students see their rank and, if you allow it, the correct answer to every question.
- If someone missed the test, switch on "Let students who missed it take it later". Their attempt is marked as taken late. You can switch this on after the test is over.
- You see everyone's score, can download the list for Excel, can open one student's answers, and can let one student take the test again.

**A new look.** The app and the website were redesigned around one idea: students come to you to learn the keyboard, so buttons look and press like keys. The colours are ink blue and marigold yellow and the app icon is an "M" key. All of this changes easily when you give us your own logo and colours.

**Pictures for courses.** When you add a course you can now give it a cover picture on the same page, and change or remove it later. There are two ways: upload a photo from your phone, or press **Make one with AI**, which draws four pictures for the course in about ten seconds; you choose one. The AI pictures only suggest the subject (a ledger and a calculator for Tally, a keyboard for typing); a real photo of your classroom is still better. Pictures are kept on your Cloudinary account, which sends students a small, fast-loading copy. Both services are free at your size.

What we still need from you is unchanged (section 8), plus: read the new privacy policy, and after the app is on the Play Store paste its link in Admin → Centre details so the website can show a "Get the Android app" button.

## 12. Update, 1 December 2026

**The mobile number is required.** Students always had to give it on the form after signing in. Now the database checks it too: a student without a number sees no videos or notes and cannot start a test, however they reach the app. Staff never fill in the form.

**Test series.** Admin → Tests now has two tabs: **Tests** and **Series**. On the Series tab you make a named series, such as "ADCA practice series" with ten tests. Inside a series you make new tests straight into it, or add tests you made before, put them in order, and take them out again. When you make a test you can also choose its series on the form, and each test in the Tests tab says which series it is in. Each test keeps its own dates and can be in more than one series. A student takes each test once, and it still shows on its own in the Tests tab. Students see the series in the Tests page's own **Series** tab (beside **Tests**), with how many tests they have done and their marks. Visitors to the website see the series' names. A series stays a draft until you switch on "Show to students". Deleting a series never deletes its tests or anyone's results.

## 13. Update, 2 December 2026

**Tests and series on one page.** Admin → Tests has two tabs, Tests and Series, each with its own "New" button.

**Retakes.** A test can now let students take it again. Switch on "Let students retake it" when you make the test, or later when you edit it. While the test is open, a student can take it as many times as they like; their best score is the one that counts in results, rank and series, and every attempt is kept. Retakes stop when the test closes, so nobody retakes after seeing the answers. With the switch off (the default), each student takes the test once, as before.

**Leaderboards.** Every test and every test series now shows a leaderboard to signed-in students: the top 10 by full name, with gold, silver and bronze medals for the first three, and each student's own place if they are lower. It updates as students finish ("So far") and becomes final when the test closes. Each student's best attempt counts; late attempts and staff are left out. The privacy policy now says that other students see these names and scores.

**Questions from a Word file.** In a test's Questions, "Upload or paste many questions" now also takes a Word file (.docx) written the same way as pasted questions; Word's own automatic numbering works too. The questions appear in the box to check, then one press adds them all.

**Easier to use.** Every search box has a magnifying glass, a hint of what to type and a clear button. A page opened from a link or refreshed in the browser now has an arrow back to the page above it.

## 14. Update, 3 December 2026

**Comments and doubts.** Under every video, and under a test once it has closed, students can now write a comment or ask a doubt, and reply to each other. Your replies, and your staff's, carry a "Centre" badge so the teacher's answer stands out.

- A student can tick **Ask the teacher privately**: then only that student and your staff see the doubt and its replies.
- Comments show at once. Any student can **report** a comment; when three students report one, it is hidden until you or your staff have looked. A student can also hide everything one person writes.
- You and your staff can reply, **pin** a useful comment to the top, hide or restore a comment, and delete one. All of this is in **Admin → Comments**, which lists first what is waiting for a reply.
- Before their first comment, each student agrees to a short list of rules (be respectful, no advertisements, no phone numbers, no test answers). Google Play asks this of every app where people write.
- Comments are text only, up to 1,000 characters, and a student can write at most 10 in an hour.

**The bell.** A bell at the top of the app, and in the side menu on the website, shows how many notifications are unread. A student is told when someone replies to their comment; your staff are told when a student comments, asks a private doubt, or reports a comment. Pressing a notification opens that comment. A reply only tells the people in that discussion, never everyone. For now the bell updates while the app is open; notifications that arrive when the app is closed are a later step.

**For the Play Store.** Because students can now write comments, the "Data safety" answers in Play Console need one more line before the next app update is sent for review. The words to use are in the Play Store listing notes.

## 15. Update, 4 December 2026

**Leaving a test.** A test can now watch whether a student stays in it. On the test form there is a new choice, **If a student leaves the test**:

- **Nothing**: as before. A student can leave and come back while their time lasts.
- **Warn once**: the first time a student leaves, they get a warning. The second time, their test is submitted as it is.
- **Submit it**: the test is submitted the first time a student leaves.

Leaving means opening another app or tab, going to the home screen, or locking the phone. On the website it means switching to another tab or minimising the browser. The student is told the rule before they start, a line on the screen reminds them during the test, and the phone's screen stays on so that it does not lock by itself.

**In the results** you see how many students left, and on each student's row: "Left once", "Submitted for leaving", or "Not watched: older app". Opening a student shows how many times they left and for how long. The file you download has the same.

Things to know:

- It stops a student switching to another app or tab on the same phone or computer. It cannot see a second phone, a book, or a friend sitting beside them.
- A student whose app is older than this update is not watched. They can still take the test, and the results say "Not watched: older app". Ask students to update the app from the Play Store before an important test.
- If a test is submitted by mistake (a phone call, a dead battery), open the student from the results and press **Let this student take the test again**.
- **Warn once** is the safer choice for most tests: one accident costs a warning, not the test.

**Following the testers.** Admin → Students has one more tab, **Daily**: the students who have been seen every day since 1 December, on the app or the website. Each row shows the Google account the student signs in with and a square for each day, so you can match them with the testers in Play Console. A student who has not opened the app yet today stays on the list until midnight; the line above the list says how many have been seen today. The list you download has two more columns: the days each student was seen since 1 December, and whether they missed none.

## 16. Update, 6 December 2026

**Notices on Home.** You can now put a notice in front of every student: today's class, an update to install, a holiday, fees. Notices sit inside the greeting at the top of Home, where the next test is. A test that is open right now stays first, because its clock is running.

- **Admin → Home notices** has three ready starts: **Today's class** (it takes itself down at the end of the day), **Update the app** (with a button to the Play Store, shown in the Android app only) and **Something else**.
- A notice has a heading, a few lines, a look (Notice, Class, Important, App update) and, if you like, one button: the app's Play Store page, a course, or a web link.
- You choose where it shows (everywhere, the app only, the website only) and can give it a time to come down by itself.
- While you type, the form shows the notice as students will see it.
- Home shows the first three notices that are switched on. The list tells you when one is switched on but not showing.

Things to know:

- A student whose app is older than this update does not see notices. So an "Update the app" notice reaches students from the next update onwards; the website shows notices to everyone at once.
- A notice is read when a student opens Home. It does not ring the bell or send a notification.

**The banners are gone.** The picture banners did not sit well on Home, so they are removed, and "Home banners" has left the admin panel. The one banner that was showing is switched off, not deleted, so that phones with an older version of the app stop showing it too.

**A colour for each course, unit, lesson and chapter.** Each can now have a background colour, chosen from eight. **Background colour** is on the course form, on the page of a unit, lesson or chapter, and in the form that makes a new one.

- A course's card takes the colour, and its cover too while it has no picture.
- A unit, lesson or chapter takes it wherever it is listed, and on its own page.
- The colours are a fixed list, so every one stays easy to read in the light and the dark look of the app.
- A student whose app is older than this update sees everything without colours.

**Typing on a phone.** When the keyboard opened on a form (a new course, a new test, a question), it covered the box being typed in. Now the page ends where the keyboard begins, and pop-up forms stand on top of it. This is fixed for every form in the app, not only those two.

## 17. Update, 9 December 2026

Six things asked for on 9 December, and one found on the way.

**Zoom on a video.** Under every video there are now two keys, zoom out and zoom in, with the zoom between them (1× to 4×).

- In the Android app two fingers pinch the video bigger, as in a photo, towards where the fingers are. (On the website a zoom starts with the + key.)
- Zoomed, the picture is dragged with a finger to the part you want, pinched bigger or smaller, and a tap pauses or plays it. YouTube's own buttons are out of reach while zoomed; zoom out to 1× to use them.
- **Full screen is now the app's own** (the key at the right of the same bar), so zoom works in full screen too, where it matters most for small text. The phone's Back key leaves full screen.
- On the website the zoom keys are there as well; full screen there is still YouTube's button, and is not zoomed.

**Stars for a video.** Under each video a student gives one to five stars, and can change them. Everyone sees the video's average and how many gave stars. In **Admin → Library** each video shows its stars ("★ 4.5 from 23"), so you know which classes to record again. Nobody is shown who gave which stars, staff included.

**Videos, notes and tests each have their own tab.** The Lessons tab of a course, and the list under a playing video, now hold videos only (inside their units, lessons and chapters). PDF notes are on the Notes tab and tests on the Tests tab; neither is repeated among the videos. The **Open notes** button under a video that has notes stays.

**Live classes.** Add a YouTube live stream's link to a unit exactly as you add any video (you can do it before the class, from YouTube's "Schedule" link, or the moment you go live).

- While the class is on, Home opens with a **LIVE** card with the class's picture and a **Watch live** button, the way YouTube shows one. Before that, Home says when it starts ("Starts in 12 minutes", "Today at 5:00 PM").
- The app asks YouTube whether the class is really on, so the card appears when you start and goes when you stop, not by the clock.
- When the class is over it stays in the same unit as an ordinary video. Nothing more to do.
- One thing to check on your YouTube channel before the first class: YouTube lets a live stream play inside another app only for channels with "advanced features" switched on (YouTube Studio → Settings → Channel → Feature eligibility). Try one short test stream first.

**Home has more on it.** From the top: a class that is live, the test you are taking or can take, the centre's notices, the next test; then every other test that is open this minute, Continue learning, the centre's documents, and the courses.

**The screen stays on while a video plays.** It used to switch itself off after a minute without a touch. It is kept on while the video plays and let go when it is paused.

**Documents for each centre.** In **Admin → Documents**, paste a Google Drive link (a file such as a PDF, or a Google Doc, Sheet or Slides), give it a name, and choose the centre it is for, or every centre.

- Students find them on Home and on a Documents page. A student is asked once which centre is theirs; the phone remembers.
- A document opens **inside the app only**, in a reader that shows Drive's preview and nothing else. The reader cannot download at all (Google Slides shows its own "Download as PDF" in a menu; pressing it does nothing), and every way out of the preview (Drive's own page, "open in the app", a link inside the file) is refused. While it is open the phone takes **no screenshot and no screen recording**, and its words cannot be selected or copied. Two fingers zoom the page, for small print (from build 14; build 13 could not zoom a document).
- **The website does not show documents**: a browser cannot stop a screenshot. It says "Read this in the app".
- **Two settings only you can make, in Google Drive, for each file.** (1) Share → "Anyone with the link" as Viewer; otherwise students get a sign-in page. (2) Share → the gear → switch off "Viewers and commenters can see the option to download, print and copy". Inside the app nothing can be downloaded whatever you set. The second setting is for outside the app: a file whose link is open can be downloaded in a browser by someone who gets hold of the link, unless Drive itself forbids it. The form reminds you of both.
- A folder link is not taken; add files one at a time.
- A student can still photograph the screen with another phone. No app can stop that.

**Found on the way: videos now start by themselves.** The page that holds the player did not understand "play" and "pause" from the app, so a video waited for a press when its page opened. That is fixed (it is on the website, so it reaches every version of the app when this goes live), and it is what lets a tap pause a zoomed video. A video also waits now while its notes or a comment are open in front of it, and carries on when the student comes back.

Things to know:

- All of this needs the next update of the Android app (build 13), except the tabs, the stars and the documents list on the website, which are there at once. A student on an older app sees no stars, no live card and no documents, and keeps YouTube's own full screen.
- A live class is announced on Home; it does not ring the bell or send a notification.

## 18. Update, 29 December 2026

Eight things asked for on 29 December. Four are built; two were already there; two wait (paid courses, and hiding Delete account).

**Home keeps to what is happening now.** From the top: the greeting, a class that is live, the test you are taking or can take, the centre's notices, the centre's newest messages, and the next test; then the other tests open this minute, and Continue learning. Nothing else.

- The courses are on the **Courses** tab, as before. The centre's **documents** moved to the bottom of the Courses tab.
- The **Call** and **WhatsApp** keys, and the centre's addresses, are on the **Contact** tab only.
- The live class link was already there: add the YouTube live stream's link to a unit, and Home shows a LIVE card while it is on (section 17).

**A time for each question.** On a test's form in **Admin → Tests**, "Time for each question" is **Off** (one clock for the whole test, as before) or a time: 15 seconds, 30 seconds, 45 seconds, 1 minute, up to 5 minutes.

- With a time chosen, students see **one question at a time**. When its time is up the next one comes by itself; a student who is done early presses **Next question**. Nobody goes back to a question, or sees the next one before it comes.
- The test then lasts as long as its questions (20 questions at 30 seconds is 10 minutes), so the "minutes" box goes away. The closing time still ends everyone's test.
- The clock is the centre's, as for every test: a student cannot get more time by closing the app or changing the phone's clock. If the phone loses its signal, the questions go on; when it is back the student is on the question that is on.
- It works with "If a student leaves the test" and with retakes.
- Students need the newest app. A student on an older app who presses Start is told something went wrong and the test does not start, so they lose nothing: after updating they get the full time. Put up an "Update the app" notice when you first use it.

**Title colour.** Beside the background colour, a course, unit, lesson or chapter can have a **title colour**: on its form, "Title colour", from the same eight colours. The name shows in that colour on the course card, on its page, in the lists and on the website's outline. Every colour on the list can be read on every background, in the light and the dark theme, so no choice makes a name unreadable.

**Messages to every student.** **Admin → Messages**: write a heading and a few lines, press **Send to all students**.

- Every student has it at once in their **notifications (the bell)**, and on **Home** for three days.
- Every student whose phone has the newest app, with notifications allowed, also gets it as a **notification on the phone**, even with the app closed. Pressing the notification opens the message. The app asks each student once whether it may show notifications.
- Under the form you see what you sent, and how many phones it reached. You can delete a message; it comes out of the app, but a notification a phone has already shown stays on that phone.
- **One thing to set up, once, for phone notifications:** a Firebase project for the app (free), in the centre's Google account. Until then messages reach students in the app only, and the list says so. The steps are in docs/operations/supabase.md, section 8; then the next app update carries it.

**Waiting.**

- **Paid courses, tests and notes, with a free trial video or notes** (and a store later): not started, as you asked. It needs a payment account and Google Play's rules for payments inside an app; the plan is in section 9 and the backlog (PAY-\*).
- **Hiding Delete account:** not changed, as you asked. Google Play requires an app with accounts to let people start deleting their account from inside the app, where they can find it. It can be made smaller (a line at the bottom of Profile instead of a button) without breaking that rule.

Things to know:

- The phone notifications and the one-question-at-a-time tests need the next update of the Android app. The new Home, the messages in the bell and on Home, the title colours and the timer on the website are there as soon as this goes live.

## Appendix: technical details (for the developer)

| Part           | Choice                                                                                                                                                                                                                     |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App            | React Native with Expo (TypeScript, Expo Router, development builds)                                                                                                                                                       |
| Video          | `react-native-youtube-iframe`; all navigation out of the player blocked; own "next lesson" screen at the end; fullscreen and landscape                                                                                     |
| PDF            | `react-native-pdf`, cached with `expo-file-system`                                                                                                                                                                         |
| Login          | `@react-native-google-signin/google-signin` with Supabase Auth (`signInWithIdToken`); Supabase OAuth on the web                                                                                                            |
| Backend        | Supabase: Postgres with row-level security, Storage bucket `notes`, Edge Functions                                                                                                                                         |
| Pictures       | Cloudinary for course covers (and, until 6 Dec 2026, banners); Cloudflare Workers AI (FLUX.1 schnell) for AI covers. Keys are function secrets                                                                             |
| Edge Functions | `youtube-meta`: title, thumbnail, duration, playlist import, embeddable and privacy check via YouTube Data API v3, key stored as a secret. `delete-account`. `upload-image`, `remove-images`, `course-image` for pictures. |
| Website        | Same Expo code exported for web (public pages, student app, admin panel), hosted as a static site under the owner's account                                                                                                |
| Push (later)   | `expo-notifications`                                                                                                                                                                                                       |

**Database**

```
profiles         id, full_name, email, phone, city, interested_course_id, created_at
staff            user_id, role (owner | admin)            -- only the owner can change
courses          id, title, short_description, thumbnail_url, duration_text,
                 original_price, price (0), is_paid (false), about_points[],
                 is_published, sort_order
sections         id, title, description                    -- reusable units
course_sections  course_id, section_id, sort_order
lessons          id, type (video | pdf), title, youtube_video_id, thumbnail_url,
                 duration_seconds, pdf_path, notes_pdf_id   -- reusable
section_lessons  section_id, lesson_id, sort_order
banners          id, image_url, course_id, sort_order, is_active   -- retired 6 Dec 2026; kept for older builds
home_notices     id, title, body, kind, link_kind, course_id, link_url, link_label,
                 audience, ends_at, is_active, position            -- since 6 Dec 2026
app_settings     phone, whatsapp, address, map_link, timings, social_links, play_store_url
tests            id, title, description, course_id, duration_minutes, starts_at, ends_at,
                 allow_late, show_review, pass_percent, is_published
test_questions   id, test_id, position, prompt, options[], marks
test_answer_keys question_id, correct_option, explanation   -- staff only
test_attempts    id, test_id, user_id, started_at, deadline_at, submitted_at, is_late
test_answers     attempt_id, question_id, selected_option
```

**Access rules**

- Signed-in students can read content once they have given their mobile number; only staff can write. Visitors who have not signed in can read course names and outlines, nothing that plays.
- Tests are timed and marked in the database. Students never read the answer key from a table.
- Users can read and update only their own profile.
- Roles live in `staff`, not in `profiles`, so a student cannot promote themselves.
- Storage bucket `notes`: public read, staff-only upload. Switch to signed URLs when paid courses start.

**Release checklist**

- Add the Play App Signing SHA-1 to the Google Cloud Android OAuth client, or Google sign-in fails in the Store build.
- Free Supabase projects pause after 7 days without activity; resume from the dashboard during development.
- Test video playback on 2–3 real Android phones, including a low-end one, before each release.
