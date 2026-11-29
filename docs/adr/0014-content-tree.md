# 0014 — Courses as a tree of reusable blocks

**Status:** Accepted, 29 Nov 2026. Extends [ADR 0005](0005-reusable-units-and-lessons.md).

## Context

The first model had one shape: course → units → videos and PDFs. The owner teaches in deeper and uneven shapes. ADCA is made of the diplomas DCA, DFA and DDTP; DCA has units (Fundamentals, Windows, MS Office, Internet); a unit has lessons, a lesson has chapters, and a chapter has videos and notes. Some courses skip levels (a course with videos straight in it, a unit with chapters but no lessons). Tests belong at every level, and students who only want to read should be able to see just the notes.

## Decision

- **Four kinds of block, any level skippable.** A course holds anything: courses, units, lessons, chapters, videos, PDFs, tests. A unit holds lessons, chapters, videos, PDFs and tests; a lesson holds chapters, videos, PDFs and tests; a chapter holds videos, PDFs and tests. A group only holds smaller groups, so the tree stays readable and cannot loop; a course can hold another course (ADCA = DCA + DFA + DDTP) but never itself.
- **Every block is made once and placed many times**, as units already were (ADR 0005). Editing the Windows unit updates every course using it.
- **Two placement tables with one ordered list per parent**: `course_items` and `section_items`, one row per placement with exactly one child column set. Groups, videos, PDFs and tests share the parent's run of positions, so they mix in the order the centre teaches. Groups are rows of `sections` with a `level`.
- **The database enforces the shape.** `add_content` checks levels and loops, `create_group` makes and places a group in one step, `remove_content` and `reorder_content` keep positions gap-free. A trigger refuses a level change that would break the rule.
- **One read, any depth.** `course_tree` returns one row per place, keyed by the path of placement ids, so a block used twice in a course appears twice. It runs as the caller, so row-level security decides what a student sees. Visibility follows reachability from a published course, including through a draft course placed inside a published one.
- **Each block's page has three tabs**: everything in order, only the notes (own PDFs and notes attached to videos, under the group they sit in), and only the tests.
- **Older builds keep working.** `course_sections` and `section_lessons` are rebuilt from the tree after every change (a course's top groups, including those of courses inside it; every video and PDF below a group). The older admin functions are rewritten on the tree. A build from before this change shows each top group with everything below it in one list.

## Consequences

- One recursive query per course page. Fine for a centre's numbers; the tables are small, and `x in (select f())` policies run their function once per query.
- Videos and PDFs placed straight in a course, and tests, are not visible to builds released before this change.
- Removing a block from a parent never deletes it; deleting it from the library removes it everywhere.
- "Lesson" now means two things in the code: a group level, and (historically) a row of `lessons`, which is a video or PDF. The UI says "video", "PDF" or "notes" for the latter.
