# Google Play: what to paste where

Everything Play Console asks for, ready to copy. The pictures are made from the app itself (`local/play-store/` on the developer's Mac: `icon-512.png`, `feature-graphic-1024x500.png`, `screenshot-1.png` to `screenshot-5.png`; regenerate them if the look changes). Steps for builds and testing: [release.md](release.md).

| Address          | Use                                                    |
| ---------------- | ------------------------------------------------------ |
| Website          | `https://mjcccomputercentre.vercel.app`                |
| Privacy policy   | `https://mjcccomputercentre.vercel.app/privacy`        |
| Account deletion | `https://mjcccomputercentre.vercel.app/delete-account` |
| Android package  | `in.mjcccomputercentre.app` (permanent once uploaded)  |

## Store listing

**App name** (30 characters at most): `Mishra Ji Computer Centre`

**Short description** (80 at most):

```
Computer courses from Mishra Ji Computer Centre: videos, notes and timed tests.
```

**Full description:**

```
Learn computers with Mishra Ji Computer Centre, Makhdumpur, Jehanabad, on your own phone.

The centre's courses, such as ADCA, DCA and Tally, are arranged unit by unit, the way they are taught in class. Each unit has short video lessons and PDF notes.

What you get
• Video lessons that play inside the app. Pause, come back later and go on to the next lesson.
• PDF notes for every unit. A PDF you have opened once opens again without internet.
• Timed tests set by the centre. Start any time while a test is open, see your score as soon as you submit, and after the test closes see your rank and the right answer to every question.
• If you miss a test, the centre can open it again for you.

How it works
1. Sign in with your Google account.
2. Tell the centre your name and mobile number.
3. Pick a course and start with its first lesson.

All courses are free right now.

The same courses and tests are on the centre's website, so you can also learn on a computer: https://mjcccomputercentre.vercel.app

Questions? Call the centre on 79924 76501.
```

**Category:** Education. **Contact email:** the centre's Gmail. **Phone:** `+91 7992476501`. **Website:** as above.

**Graphics:** app icon `icon-512.png` (512 × 512, 32-bit PNG), feature graphic `feature-graphic-1024x500.png`, phone screenshots `screenshot-1.png` to `screenshot-5.png` (1080 × 1920).

## App content

### Privacy policy

`https://mjcccomputercentre.vercel.app/privacy`

### App access (Sign-in details)

Choose **All or some functionality in my app is restricted**, then add instructions:

- **Name:** Google review account
- **Username:** the review Gmail (a student account, never staff: staff see students' names and phone numbers)
- **Password:** its password. Keep 2-Step Verification off on that Gmail until the review and closed testing are over.
- **Any other information:**

```
Tap "Continue with Google", choose "Use another account" and sign in with the
email and password above. This is a student account with its details already
filled in: it opens the courses, video lessons, PDF notes and timed tests.
The Admin tab is only for the centre's staff to manage content.
```

Before submitting, sign in once with the review Gmail on the website and fill in the form, so reviewers land in the app.

### Target audience

Ages **13–15, 16–17 and 18 and over**. Not under 13: the privacy policy says 13 and above, and under-13 brings Google's Families policy.

### Data safety

| Question                                    | Answer                                                                                              |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Does your app collect or share user data?   | Yes                                                                                                 |
| Is all user data encrypted in transit?      | Yes                                                                                                 |
| Can users ask for their data to be deleted? | Yes. Account deletion URL as above                                                                  |
| Is any data shared with third parties?      | No. Supabase and Cloudinary store it on the centre's behalf, which Google does not count as sharing |

Data types, all **collected, not shared**, processed for **App functionality** and **Account management**:

| Type                                                                                                                                                                                                                                                          | Required?                               | Extra purpose                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Personal info → Name                                                                                                                                                                                                                                          | Required                                | Developer communications                                                                                 |
| Personal info → Email address                                                                                                                                                                                                                                 | Required                                | Developer communications                                                                                 |
| Personal info → Phone number                                                                                                                                                                                                                                  | Required                                | Developer communications (the centre calls about courses and results)                                    |
| Personal info → Address (village or town)                                                                                                                                                                                                                     | Optional                                |                                                                                                          |
| App activity → Other user-generated content (test answers)                                                                                                                                                                                                    | Required to take a test                 |                                                                                                          |
| App activity → Other user-generated content (comments and replies under videos and tests, since 3 Dec 2026)                                                                                                                                                   | Optional (only if the student comments) | Shown to other signed-in students with the student's name, unless asked privately                        |
| App activity → App interactions (scores and when a test was taken; since 4 Dec 2026, how often and for how long a student left a test that counts leaving; videos watched and how far, PDFs opened; the days the app was opened and minutes watched each day) | Required (collected as the app is used) | App functionality and Analytics (since 1 Dec 2026: staff see how many students use the app each day)     |
| Device or other IDs (the phone's notification token, since 29 Dec 2026; only if the student allows notifications)                                                                                                                                             | Optional                                | App functionality (sending the centre's messages to the phone). Deleted at sign-out and with the account |

Not collected: location, contacts, photos, files, device IDs, financial or health data. Nothing is used for advertising.

Counting how often a student leaves a test (since 4 Dec 2026) is an app interaction, a type already declared above: the form's answers do not change. The app notes only that it went to the background; it never reads which app was opened, and uses no camera, microphone or screen capture.

The build with phone notifications (since 29 Dec 2026) declares `POST_NOTIFICATIONS` (Android 13 asks the student) and `RECEIVE_BOOT_COMPLETED` (from `expo-notifications`); neither needs a declaration in Play Console. Which messages a student opened is an app interaction, linked to the account and deleted with it. The stars a student gives a video (since 9 Dec 2026) are an app interaction too, linked to the account and deleted with it: no change to the form's answers. Documents are the centre's own files and collect nothing; they load from Google Drive inside the app, as videos load from YouTube. The app declares no photo or camera permission: `expo-screen-capture` would add `READ_MEDIA_IMAGES` (Android 13), and `app.config.ts` removes it (the app only blocks capture, which needs none). `DETECT_SCREEN_CAPTURE` (Android 14 and newer) stays, because the library registers for it at start-up and Android closes an app that does so without it; it is granted at install, shows the student nothing, and is not a data type in the Data safety form (the app does nothing when a screenshot is taken elsewhere).

### User-generated content (comments)

Since 3 Dec 2026 students write comments under videos and tests, so Google Play's user-generated content policy applies. What it asks for, and where the app has it:

- **Users accept rules before posting**: the comment rules sheet before a first comment (the rules are also on the privacy page).
- **Reporting content**: three dots on any comment → Report this comment. Three reports hide a comment until staff have looked.
- **Blocking a person**: three dots → Hide this person's comments; undone from Hidden people.
- **Moderation**: Admin → Comments (reported comments first); staff hide or delete a comment, and can delete a student's account (Admin → Students).

If the content rating questionnaire asks whether users can interact or exchange content, answer **Yes** (comments, moderated, with reporting and blocking). Update the Data safety form with the row above before the build with comments goes to review (backlog CMT-07).

## Checklist for the day the review Gmail is ready

1. Sign in with the review Gmail at the website and fill in the form.
2. Play Console → Test and release → Testing → **Internal testing** → Create release → upload the `.aab` from expo.dev (Builds → the latest production build → Download) → add your own Gmail as a tester → roll out.
3. Play Console → Test and release → **App integrity** → App signing → copy the **App signing key SHA-1**. In Google Cloud → APIs & Services → Credentials, create an **Android** OAuth client with package `in.mjcccomputercentre.app` and that SHA-1.
4. Install the app from the internal-testing link and check that Google sign-in, a video and a PDF work.
5. Fill in App content and the store listing from this page.
6. **Closed testing**: create the track, add the testers' Gmail addresses (15–20), promote the same build, send them the opt-in link. Fourteen days later, apply for production from the Dashboard.
