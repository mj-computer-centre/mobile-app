# Backlog

Status: `done` (built and verified by `pnpm check`), `todo`, `blocked` (needs the owner).

## Foundation (FND)

| ID     | Story                                                                                  | Status |
| ------ | -------------------------------------------------------------------------------------- | ------ |
| FND-01 | Monorepo (pnpm, Turborepo), TypeScript strict, ESLint with module boundaries, Prettier | done   |
| FND-02 | 600-line file check with grandfather list, in CI                                       | done   |
| FND-03 | Database schema, row-level security, ordering functions, storage buckets               | done   |
| FND-04 | SQL access-rule tests on a throwaway Postgres (`pnpm db:verify`)                       | done   |
| FND-05 | Shared domain package with unit tests                                                  | done   |
| FND-06 | Edge functions `youtube-meta` and `delete-account`, deno-checked                       | done   |
| FND-07 | CI workflow (typecheck, lint, format, file length, tests, DB, functions, web build)    | done   |

## Student app (STU)

| ID     | Story                                                                                       | Status |
| ------ | ------------------------------------------------------------------------------------------- | ------ |
| STU-01 | Google sign-in (native) and Supabase OAuth (web)                                            | done   |
| STU-02 | One-time profile form: name, mobile, village/town, course of interest                       | done   |
| STU-03 | Home: greeting, next test, banners, course row, call and WhatsApp keys                      | done   |
| STU-04 | Courses list with ₹0 / crossed-out price / % off                                            | done   |
| STU-05 | Course page: about points, units (Unit N – title), lessons, the course's tests              | done   |
| STU-06 | In-app YouTube player with navigation guard, next video, Up next card, full-screen rotation | done   |
| STU-07 | In-app PDF viewer with on-device cache                                                      | done   |
| STU-08 | Catalog cached on the device for offline reopening                                          | done   |
| STU-09 | Contact tab from editable settings                                                          | done   |
| STU-10 | Profile: edit, share app, privacy policy, sign out, delete account                          | done   |
| STU-11 | Public privacy policy and account-deletion pages                                            | done   |
| STU-12 | Mobile number required: no lessons or tests until it is given, enforced by the database     | done   |

## Tests (TEST)

How tests behave: [architecture/tests.md](architecture/tests.md).

| ID      | Story                                                                                                                     | Status |
| ------- | ------------------------------------------------------------------------------------------------------------------------- | ------ |
| TEST-01 | Tables, access rules and functions: window, deadline, one attempt, late attempts, computed scores                         | done   |
| TEST-02 | Tests tab: open now, coming up, missed but still open, past                                                               | done   |
| TEST-03 | A test's page: rules before starting, start, continue, result with score and rank                                         | done   |
| TEST-04 | Taking a test: clock from the server, answers saved as chosen, question grid, auto-submit                                 | done   |
| TEST-05 | Seeing the answers after the test closes, with the centre's explanations                                                  | done   |
| TEST-06 | Admin: create and edit tests, questions one by one or pasted in bulk, reorder                                             | done   |
| TEST-07 | Admin: results, download for Excel, one student's answers, let a student take it again                                    | done   |
| TEST-08 | Admin: "Let students who missed it take it later" switch                                                                  | done   |
| TEST-09 | Notification when a test opens (with LTR-01)                                                                              | todo   |
| TEST-10 | Pictures in questions                                                                                                     | todo   |
| TEST-11 | Shuffle questions and options per student                                                                                 | todo   |
| TEST-12 | Tests only for the students of one course (needs enrolments, PAY-01)                                                      | todo   |
| TEST-13 | Typing test                                                                                                               | todo   |
| TEST-14 | Test series: staff group tests into named series; students see series and progress; website lists them                    | done   |
| TEST-15 | Series results: one rank across all the tests of a series, and a download for Excel                                       | todo   |
| TEST-16 | Retakes: a switch per test; any number of attempts while open; the best one counts                                        | done   |
| TEST-17 | Leaderboards for every test and series: top 10 with medals, the student's own place, live                                 | done   |
| TEST-18 | Upload a Word file (.docx) of questions; Word's own numbering understood                                                  | done   |
| TEST-19 | Leaving a test: a choice per test (nothing, warn once, submit it); leaves counted in the database; flagged in the results | done   |
| TEST-20 | A watched test can refuse an app too old to report leaving ("Update the app to take this test")                           | todo   |
| TEST-21 | Block screenshots and screen recording while a test is open (needs `expo-screen-capture`, so a new Android build)         | todo   |
| TEST-22 | Results: show only the students who left; a list of every attempt of one student                                          | todo   |

## Comments and notifications (CMT)

| ID     | Story                                                                                                                   | Status  |
| ------ | ----------------------------------------------------------------------------------------------------------------------- | ------- |
| CMT-01 | Comments under videos and closed tests: public or asked privately, replies one level deep, edit and delete your own     | done    |
| CMT-02 | Access in the database: tables with no grants, read and written through functions; SQL tests                            | done    |
| CMT-03 | Moderation: report (three reports hide until staff look), staff hide, restore, pin and delete; hide a person's comments | done    |
| CMT-04 | Comment rules accepted before a first comment; shown on the privacy page; 10 comments an hour                           | done    |
| CMT-05 | The bell: notifications read and unread, for the people a reply concerns; opening one opens the thread                  | done    |
| CMT-06 | Admin → Comments: to answer, reported, private, all                                                                     | done    |
| CMT-07 | Update the Play Console's Data safety form for comments (docs/operations/play-store-listing.md)                         | blocked |
| CMT-08 | Push notifications to the phone for replies (with LTR-01: Firebase, device tokens, an edge function)                    | todo    |
| CMT-09 | Pictures in comments; mentioning a person; comments under PDFs                                                          | todo    |
| CMT-10 | Check comments on a real phone: the keyboard over the reply box, the sheet menus (with TST-02)                          | todo    |

## Public website (WEB)

| ID     | Story                                                                                          | Status |
| ------ | ---------------------------------------------------------------------------------------------- | ------ |
| WEB-01 | Visitors can read published courses and outlines; `public_*` functions; SQL tests              | done   |
| WEB-02 | Home page: course keyboard, real counts, courses, how it works, coming tests, visit the centre | done   |
| WEB-03 | Public courses list, course outline, tests and contact pages                                   | done   |
| WEB-04 | Top bar, footer with Privacy policy and Delete your account, page titles and descriptions      | done   |
| WEB-05 | "Get the Android app" button from the Play Store link in Admin → Centre details                | done   |
| WEB-06 | Pre-render the public pages to HTML at build time (needs CSS-driven layouts; ADR 0008)         | todo   |
| WEB-07 | Sitemap, and a share picture for links pasted into WhatsApp                                    | todo   |

## Design (DSN)

| ID     | Story                                                                                                                                                                                                      | Status |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| DSN-01 | Design system of keys: tokens, Anek Latin, light and dark ([design-system.md](architecture/design-system.md))                                                                                              | done   |
| DSN-02 | Every student, admin and public screen rebuilt on it                                                                                                                                                       | done   |
| DSN-03 | App icon, adaptive icon, splash mark and favicon (the MJCC key, cap, screen)                                                                                                                               | done   |
| DSN-04 | Check the new look on 2–3 real Android phones, including a low-end one (with TST-02)                                                                                                                       | todo   |
| DSN-05 | Light and motion ([ADR 0013](adr/0013-backlit-light-and-motion.md)): the stage, lit keys, the backlit keyboard that types the headline, arrivals, counting figures, shimmer, the live light, the key burst | done   |
| DSN-06 | Check the motion on a low-end Android phone: smooth scrolling on Home and the public home page, no dropped frames while typing in a test                                                                   | todo   |
| DSN-07 | Pictures on the stage: use a course's own cover in the home page's top section once covers exist                                                                                                           | todo   |
| DSN-08 | Every search box: magnifying glass, placeholder, clear button (`SearchField`)                                                                                                                              | done   |
| DSN-09 | An arrow up to the parent page where a refreshed or linked page has no back button                                                                                                                         | done   |

## Admin (ADM)

| ID     | Story                                                                                                                                                                                                                          | Status |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ |
| ADM-01 | Admin tab and website, staff-only                                                                                                                                                                                              | done   |
| ADM-02 | Dashboard: students, new this week, live courses, lessons, tests                                                                                                                                                               | done   |
| ADM-03 | Courses: create, edit, cover picture, publish, reorder, delete                                                                                                                                                                 | done   |
| ADM-04 | Units in a course: add new, add existing (shared), reorder, remove                                                                                                                                                             | done   |
| ADM-05 | Unit editor: rename, lessons reorder/remove, add from library                                                                                                                                                                  | done   |
| ADM-06 | Add YouTube video or whole playlist, with playability warnings                                                                                                                                                                 | done   |
| ADM-07 | Upload unit-wise PDFs; attach topic-wise notes to a video                                                                                                                                                                      | done   |
| ADM-08 | Library: units and lessons with usage counts, rename, delete                                                                                                                                                                   | done   |
| ADM-09 | Students list, search, call, CSV export for Excel                                                                                                                                                                              | done   |
| ADM-10 | Home banners: add, show/hide, link to course, reorder, delete                                                                                                                                                                  | done   |
| ADM-11 | Centre details form, with the Play Store link                                                                                                                                                                                  | done   |
| ADM-12 | Staff management (owner only)                                                                                                                                                                                                  | done   |
| ADM-13 | Staff shortcuts on the pages students see: New course on Courses (with drafts shown), Edit on a course, New test and Manage tests on Tests, Edit and Results on a test                                                         | done   |
| ADM-14 | Several centres (branches) on the Contact page, with Directions each; add, change, reorder and remove them in Centre details                                                                                                   | done   |
| ADM-15 | Students page with each student's progress (videos watched, PDFs, tests, last active) and a page per student: courses, recent lessons, test scores                                                                             | done   |
| ADM-16 | Delete a student's account from their page in Admin → Students (`remove-student` function; staff are refused)                                                                                                                  | done   |
| ADM-18 | Students page day by day: closed-test tracker (12 testers × 14 days), students seen each day, search, filters (today, 7 days, away), 14-day strip per student; each student's 30 days with minutes watched and lessons per day | done   |
| ADM-17 | Coming soon: a published course announced before it opens; its card shows, what it holds stays hidden from students and visitors                                                                                               | done   |
| ADM-19 | Students page: a "Daily" tab with the students seen every day since 1 Dec, their Google accounts and days, for following Google Play's testers                                                                                 | done   |

## Pictures (IMG)

| ID     | Story                                                                                                                                                                                       | Status |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| IMG-01 | Course covers and banners kept on Cloudinary: `upload-image` and `remove-images` functions, signed requests, keys only in function secrets ([ADR 0011](adr/0011-pictures-on-cloudinary.md)) | done   |
| IMG-02 | Covers and banners shown through Cloudinary at a fixed width, cropped to 16:9; pictures from before Cloudinary still shown from the `media` bucket                                          | done   |
| IMG-03 | **Make one with AI**: four pictures drawn for a course, choose one; `course-image` function, 40 a day counted in the database ([ADR 0012](adr/0012-ai-course-pictures.md))                  | done   |
| IMG-04 | Add or make a cover while creating a course; change or remove it later                                                                                                                      | done   |
| IMG-05 | `pnpm images:verify` checks the Cloudinary and Cloudflare keys with real requests                                                                                                           | done   |
| IMG-06 | Shrink a photo on the phone before uploading it (needs `expo-image-manipulator` and a new build)                                                                                            | todo   |
| IMG-07 | Move the pictures still in the `media` bucket to Cloudinary, then empty the bucket                                                                                                          | todo   |
| IMG-08 | AI pictures for home banners                                                                                                                                                                | todo   |

## Content tree (TREE)

| ID      | Story                                                                                                                                                                                               | Status |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| TREE-01 | Courses, units, lessons and chapters, any level skippable, courses inside courses; `course_items`, `section_items`, levels and loops checked in the database ([ADR 0014](adr/0014-content-tree.md)) | done   |
| TREE-02 | Tests at any level, placed in order with videos and notes                                                                                                                                           | done   |
| TREE-03 | Every course, unit, lesson and chapter page with tabs: everything in order, notes only, tests only                                                                                                  | done   |
| TREE-04 | Admin: build any block from new or existing blocks, reorder, change a group's level                                                                                                                 | done   |
| TREE-05 | Older builds keep working: `course_sections` and `section_lessons` rebuilt from the tree                                                                                                            | done   |
| TREE-06 | Drop the older tables and functions once no installed build uses them                                                                                                                               | todo   |

## Operations (OPS) — needs the owner

| ID     | Story                                                                                                                                                                                                               | Status  |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| OPS-01 | Create the Supabase dev and production projects; push migrations; deploy functions; set secrets                                                                                                                     | blocked |
| OPS-02 | Google Cloud: OAuth consent screen, Web/Android client ids, YouTube Data API key                                                                                                                                    | blocked |
| OPS-03 | Confirm the Android package name (permanent once published): `app.config.ts` and `.env.example` disagree                                                                                                            | blocked |
| OPS-04 | Play Console account, store listing, Data safety form, privacy policy and account-deletion URLs                                                                                                                     | blocked |
| OPS-05 | Deploy the website; set `EXPO_PUBLIC_PLAYER_PAGE_URL`; add its address to Supabase redirect URLs                                                                                                                    | todo    |
| OPS-06 | Owner reads the privacy policy text (rewritten 28 Nov 2026 to cover tests and the website)                                                                                                                          | blocked |
| OPS-07 | The centre's own logo: the MJCC key wearing a cap, with a screen (chosen Nov 2026)                                                                                                                                  | done    |
| OPS-08 | Closed testing with 12+ testers for 14 days, then production                                                                                                                                                        | blocked |
| OPS-09 | Add the Play App Signing SHA-1 to the Android OAuth client after the first upload                                                                                                                                   | todo    |
| OPS-10 | Push the five `20261128…` migrations (tests, public website, AI picture limit) to the production Supabase project; regenerate types (done 28 Nov 2026; a separate dev project still needs them when it exists)      | done    |
| OPS-12 | Set the Cloudinary and Cloudflare secrets on the production Supabase project and deploy `course-image`, `upload-image`, `remove-images` (done 28 Nov 2026; [supabase.md](operations/supabase.md), sections 4 and 5) | done    |
| OPS-11 | After publishing, paste the Play Store link in Admin → Centre details                                                                                                                                               | todo    |

## Testing (TST)

| ID     | Story                                                                                             | Status |
| ------ | ------------------------------------------------------------------------------------------------- | ------ |
| TST-01 | Component tests (jest-expo + Testing Library) for the access gate, admin forms and the test clock | todo   |
| TST-02 | No-exit checklist on 2–3 real Android phones, including a low-end one                             | todo   |
| TST-03 | End-to-end run against the dev project: sign in, add playlist, watch, open notes, delete account  | todo   |
| TST-04 | End-to-end test run: create a test, take it on a second phone, let time run out, take one late    | todo   |

## After launch (LTR)

| ID     | Story                                                                            | Status |
| ------ | -------------------------------------------------------------------------------- | ------ |
| LTR-01 | Push notification when a new lesson is added                                     | todo   |
| LTR-02 | Continue watching and progress tracking (resume videos, Continue, Watched ticks) | done   |
| LTR-08 | "% complete" bar on each course card, counting part-watched videos               | done   |
| LTR-03 | Search across courses and lessons                                                | todo   |
| LTR-04 | Hindi / English switch                                                           | todo   |
| LTR-05 | Certified students gallery                                                       | todo   |
| LTR-06 | Topic quizzes (built as Tests, TEST-\*)                                          | done   |
| LTR-07 | Recently added lessons on Home                                                   | todo   |

## Paid courses (PAY)

| ID     | Story                                                                        | Status |
| ------ | ---------------------------------------------------------------------------- | ------ |
| PAY-01 | Enrolments; visibility helpers check enrolment for paid courses              | todo   |
| PAY-02 | Private video hosting for paid videos (Unlisted YouTube links can be shared) | todo   |
| PAY-03 | Private notes bucket with signed URLs for paid courses                       | todo   |
| PAY-04 | Payment flow that follows Google Play's billing rules                        | todo   |
| PAY-05 | One phone per account; screenshot blocking                                   | todo   |
