# Data model

```
auth.users ─1:1─ profiles            staff (user_id → auth.users, role owner|admin)

courses ──< course_items >── a course │ a section │ a lesson │ a test      (one run of positions)
sections ──< section_items >── a section │ a lesson │ a test              (one run of positions)
  sections.level: unit │ lesson │ chapter      lessons: video │ pdf, notes_lesson_id → lessons (a PDF)
course_sections, section_lessons: the older shape, rebuilt from the two above for older builds
banners (→ courses)                 app_settings (single row)      centres (the branches)

tests (→ courses) ──< test_questions ──1:1── test_answer_keys
  └──< test_attempts (→ auth.users) ──< test_answers >── test_questions
```

| Table                  | Purpose                                                                                                                                                                                                                                                                                                     |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`             | One per user, created by a trigger on `auth.users`. Name, email, phone (10-digit Indian mobile), village/town, course of interest.                                                                                                                                                                          |
| `staff`                | Who can manage content. Changed only through `add_staff_by_email` / `remove_staff` (owner only). A trigger keeps at least one owner.                                                                                                                                                                        |
| `courses`              | Title, description, cover picture (`thumbnail_path`, see Pictures below), duration, prices in paise (`original_price_paise` is the crossed-out price), about points, published flag, `coming_soon` (the card shows, what it holds stays hidden from students and visitors), sort order.                     |
| `course_items`         | What a course holds, in order: other courses, groups, videos/PDFs and tests, sharing one gap-free `position` run. Exactly one child column is set.                                                                                                                                                          |
| `sections`             | Reusable groups: a unit, lesson or chapter (`level`). Made once, usable in many courses and groups.                                                                                                                                                                                                         |
| `section_items`        | What a group holds, in order: smaller groups (by level), videos/PDFs and tests.                                                                                                                                                                                                                             |
| `course_sections`      | The older course ↔ unit list, rebuilt from the tree after every change (a course's top groups, including those of courses inside it) so builds from before the tree keep working. Never written directly.                                                                                                   |
| `lessons`              | Reusable library items: `video` (YouTube id, unique) or `pdf` (storage path). A video may point to a PDF lesson as its topic-wise notes. (In the app's code a "lesson" row is a video or PDF; the "Lesson" level is a group.)                                                                               |
| `section_lessons`      | The older unit ↔ video/PDF list, rebuilt from the tree: every video and PDF below a group, in order. Never written directly.                                                                                                                                                                                |
| `banners`              | Home screen pictures (`image_path`, see Pictures below), optionally linked to a course.                                                                                                                                                                                                                     |
| `app_settings`         | The centre's contact details and the app's Play Store link (exactly one row). `address` and `map_url` are kept for builds before the branches (version code 6 and older) and hold the main branch.                                                                                                          |
| `centres`              | The centre's branches (Makhdumpur, Paibigha, Kespa): name, address, optional Maps link, `position` (the first is the main branch). Phone, WhatsApp and timings stay in `app_settings`, shared by all.                                                                                                       |
| `lesson_progress`      | One row per student and video or PDF they opened: where they are in the video (`position_seconds`, `duration_seconds`), `completed_at` (90 % of a video watched, or a PDF opened; never cleared), the course it was last opened from, first and last opened. Written only through `record_lesson_progress`. |
| `lesson_activity_days` | One row per student, India day and video or PDF: seconds of the video actually played that day (a jump ahead is not counted), first and last time. Written only through `record_lesson_progress`.                                                                                                           |
| `app_open_days`        | One row per student and India day they opened the app or the website: how many times, on which. Written only through `record_app_open`.                                                                                                                                                                     |
| `tests`                | A timed multiple-choice test: name, instructions, optional course, minutes allowed, the window students can start in (`starts_at`–`ends_at`), late attempts, review, pass mark, draft.                                                                                                                      |
| `test_questions`       | A question: prompt, two to six options, marks, gap-free `position` per test.                                                                                                                                                                                                                                |
| `test_answer_keys`     | The correct option and an explanation, one row per question. A table of its own so row-level security can hide it from students (a policy hides rows, not columns).                                                                                                                                         |
| `test_attempts`        | One per student per test: when they started, their deadline, when they submitted, whether it was late.                                                                                                                                                                                                      |
| `test_answers`         | The option a student chose for a question of their attempt.                                                                                                                                                                                                                                                 |
| `ai_image_usage`       | How many AI pictures were drawn on each day (UTC). No personal data. Nobody reads or writes it directly: `use_ai_image_allowance` counts in it.                                                                                                                                                             |

Scores are never stored. They are worked out from `test_answers` and `test_answer_keys` each time they are read, so correcting a wrong key re-marks every attempt. How tests behave (the window, deadlines, late attempts, when answers are shown) is in [tests.md](tests.md).

Views (all `security_invoker`, so table RLS applies): `student_daily_activity` (each student's days: app opens, seconds watched, videos, PDFs and tests started; staff left out), `student_directory`, `student_progress` (each student with videos started and watched, PDFs opened, courses opened, tests taken and when last active), `staff_directory`, `section_usage` and `lesson_usage` (how many places use each group, video or PDF), `test_usage` (question, mark and attempt counts for the admin list).

## The content tree

Decided in [ADR 0014](../adr/0014-content-tree.md). A course holds anything, in the centre's order; a group holds only smaller groups:

| Block   | Can hold                                               |
| ------- | ------------------------------------------------------ |
| Course  | courses, units, lessons, chapters, videos, PDFs, tests |
| Unit    | lessons, chapters, videos, PDFs, tests                 |
| Lesson  | chapters, videos, PDFs, tests                          |
| Chapter | videos, PDFs, tests                                    |

Any level can be skipped. Every block is made once and placed in many parents. The database refuses a group inside a group of the same or a smaller level (`level_not_allowed`), a course inside itself (`content_loop`), and a level change that would break either rule (`level_conflict`). A test given a course in its form is placed at the end of that course automatically.

The app reads a course with `course_tree(course_id)`: one row per place, any depth, keyed by the path of entry ids, run as the caller so row-level security applies. The website reads `public_course_tree(course_id)`: titles, kinds and lengths only. `toContentTree` (`packages/shared/src/catalog`) turns either into a tree; `tree.ts` walks it (next video, notes, tests, counts).

## Pictures

`courses.thumbnail_path` and `banners.image_path` hold where a picture is kept, in one of two forms:

- a **Cloudinary URL** (`https://res.cloudinary.com/<cloud>/image/upload/v…/mishra-computer-centre/courses/<name>.jpg`), for every picture stored since 28 Nov 2026;
- a **path in the `media` storage bucket** (`courses/<course id>/<file>`, `banners/<file>`), for pictures uploaded before that.

`isCloudinaryImage` (`packages/shared/src/images`) tells them apart, and nothing else is ever treated as a URL: any other value is looked for in the bucket, so a stray link in these columns cannot make the app load a picture from somewhere unknown. The pictures themselves are outside the database. The `upload-image` function decides who may store one (staff only); row-level security decides, as before, who may put it on a course or banner.

## Access rules (row-level security)

| Data                                           | Students (signed in)                                                                                                                                                            | Staff                                                                       | Before sign-in (the public website)               |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------- |
| Courses                                        | published only                                                                                                                                                                  | all, write                                                                  | published only, read                              |
| Groups, videos, PDFs, contents                 | everything reachable from a published course that is not coming soon, at any depth, including a draft course inside a published one (and notes PDFs attached to visible videos) | all; write groups and videos/PDFs directly, contents only through functions | titles only, through `public_course_tree`         |
| Banners                                        | active only                                                                                                                                                                     | all, write                                                                  | none                                              |
| Branches (`centres`)                           | read                                                                                                                                                                            | read, write; reorder through `reorder_centres`                              | read                                              |
| Progress (`lesson_progress`)                   | own rows, read; written through `record_lesson_progress`                                                                                                                        | read all (the Students pages)                                               | none                                              |
| Days (`lesson_activity_days`, `app_open_days`) | own rows, read; written through the two functions                                                                                                                               | read all (the Students pages)                                               | none                                              |
| Contact details                                | read                                                                                                                                                                            | read, update                                                                | read                                              |
| Profiles                                       | own row: read, update                                                                                                                                                           | read all                                                                    | none                                              |
| Staff                                          | own row                                                                                                                                                                         | read all; change through owner-only functions                               | none                                              |
| Tests                                          | published only                                                                                                                                                                  | all, write                                                                  | titles and times, through `public_upcoming_tests` |
| Test questions                                 | only of a test they have started                                                                                                                                                | all; write only through functions                                           | none                                              |
| Answer keys                                    | never from the table; through `test_attempt_review` once the test is over                                                                                                       | all                                                                         | none                                              |
| Attempts and answers                           | own, read; changed only through `start_test` / `save_…` / `submit_test`                                                                                                         | read all; delete an attempt (lets the student take it again)                | none                                              |
| Storage `notes`, `media`                       | read                                                                                                                                                                            | upload, replace, delete                                                     | public URLs                                       |
| AI picture count                               | none                                                                                                                                                                            | only through `use_ai_image_allowance`                                       | none                                              |

Visibility helpers (`private.section_is_visible`, `private.lesson_is_visible`, `private.has_attempt`, `private.owns_attempt`) are security-definer functions in the unexposed `private` schema. When paid courses arrive, the course helpers gain an enrolment check (PAY-01).

A visitor never reads lessons, units or tests from the tables: YouTube ids and PDF files stay behind sign-in, which is how the centre learns who its students are. The website gets course outlines, counts and test times from `public_*` functions that return only titles and numbers.

## Functions

| Function                                                                           | Who                     | What                                                                                          |
| ---------------------------------------------------------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------- |
| `add_content`, `remove_content`, `reorder_content`, `create_group`                 | staff                   | what a course or group holds, and in what order; checks levels and loops                      |
| `record_lesson_progress`                                                           | signed in               | saves a lesson opened or a place in a video; decides what counts as watched                   |
| `record_app_open`                                                                  | signed in               | counts a day the app or the website was opened (`app_open_days`)                              |
| `student_course_progress`                                                          | staff, or the student   | a student's videos watched (and part-watched, `videos_progress`) and PDFs opened per course   |
| `reorder_centres`                                                                  | staff                   | puts the branches in the order given (every branch, once each)                                |
| `attach_section`, `detach_section`, `reorder_course_sections`                      | staff                   | the older names, kept for older builds, now working on the tree                               |
| `attach_lesson`, `attach_lessons`, `detach_lesson`, `reorder_section_lessons`      | staff                   | the older names for a group's videos and PDFs, now on the tree                                |
| `course_tree`                                                                      | signed in               | a course's tree, as the caller may see it                                                     |
| `public_course_tree`                                                               | anyone                  | a published course's outline: titles, kinds and lengths                                       |
| `add_staff_by_email`, `remove_staff`                                               | owner                   | staff management                                                                              |
| `admin_dashboard_stats`                                                            | staff                   | counts for the admin home, including tests                                                    |
| `save_test_question`, `import_test_questions`, `delete_test_question`, `reorder_…` | staff                   | questions with their answer keys, kept in gap-free order                                      |
| `test_results`                                                                     | staff                   | everyone who took a test, best score first                                                    |
| `start_test`                                                                       | signed in               | starts the caller's attempt if the test is open (or late attempts are allowed), or resumes it |
| `save_test_answers`, `submit_test`                                                 | signed in               | answers while the clock runs; submitting sends every answer again                             |
| `my_tests`                                                                         | signed in               | published tests with the caller's attempt and score, and the server's time                    |
| `test_attempt_summary`, `test_attempt_review`                                      | owner of attempt, staff | the result; the answers once the test window has ended                                        |
| `use_ai_image_allowance`                                                           | staff                   | counts one AI picture against today's 40, or raises `ai_images_used_up`                       |
| `public_course_outline`, `public_site_stats`, `public_upcoming_tests`              | anyone                  | what the public website shows                                                                 |
| `private.bootstrap_owner(email)`                                                   | SQL editor only         | makes the first owner                                                                         |

All raise `mcc:<code>` errors that the app maps to messages. Tests: `supabase/tests/*.test.sql`, run by `pnpm db:verify`.
