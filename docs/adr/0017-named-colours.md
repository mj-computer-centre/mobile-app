# 0017 — Named colours for courses and groups: the database holds a name, the theme holds the shades

**Status:** Accepted, 6 Dec 2026.

## Context

The owner asked to choose a background colour "course-wise, unit-wise, lesson-wise, chapter-wise": the plain white cards of a long course all look alike. Until now colour was the design system's alone ([ADR 0010](0010-design-system-of-keys.md)): every colour is a theme token, and both themes must work. A course without a picture did already have a colour of its own, taken from its title, with a white legend on it.

Three facts shaped the decision:

- The app has a light and a dark theme, and students use both. A colour that reads well on white can be unreadable on ink, and the other way round. One stored shade cannot serve both.
- The person choosing is a teacher on a phone, not a designer. A colour picker with any colour in it lets them choose pale yellow with white writing on it, and nobody finds out until a student cannot read the unit's name.
- Builds 12 and older are installed and know nothing of colours; and the list of colours will change.

## Decision

- **The database holds a name.** `courses.color` and `sections.color` are one lower-case word (`blue`, `teal`) or null. A check on the column refuses anything else, so a shade (`#FF0000`) can never be stored. The list of names is `CONTENT_COLORS` in `@mcc/shared`; the column does not list them, so adding a colour needs no migration.
- **The theme holds the shades.** `tints` in `ui/theme.ts` gives each name a filled `face` and `edge` (a white legend sits on it: a course's cover, the mark on a unit's icon) and, for each theme, a `soft` background, the `line` around it and an `ink` for icons on it. `useTint(name)` returns the set for the theme in use. TypeScript refuses a build in which a name on the list has no shades.
- **Every pair is checked for contrast**, 4.5:1 or better: white on `face`; `text`, `textMuted` and `ink` on `soft`, in both themes. Ordinary writing on a tinted surface stays `text` and `textMuted`, so nothing else needs checking when a colour is added.
- **Each thing has its own colour or none.** A unit does not take its course's colour, and a chapter does not take its unit's. A block is made once and sits in many places ([ADR 0014](0014-content-tree.md)): its colour is its own everywhere, which is also the only reading that makes sense for a unit used in two courses of different colours.
- **Where it shows.** A course: the face of its card, and its cover while it has no picture (in place of the colour taken from its title). A unit, lesson or chapter: the heading of its panel, its line inside another's list, the heading of its own page, its mark in the admin's lists, and its line in the public website's outline. What a panel holds stays on the plain surface: thumbnails and status badges read best there.
- **The tree carries it.** `course_tree` and `public_course_tree` return `color` as their last column. A function's columns cannot be changed in place, so both were dropped and made again; older builds are sent the new column and ignore it, because they read the columns they know by name.
- **An unknown name is no colour, and is not lost.** `toContentColor` returns null for a name this build does not know, so a colour added later shows as none on an older build instead of breaking it. The forms keep the name as it is stored (a string, not a known colour), so renaming a course on an older build does not wipe a colour chosen on a newer one; the picker says the colour is a newer one and leaves it unless another is chosen.

## Consequences

- The centre cannot choose any colour it likes: eight, for now. A ninth is one entry in `CONTENT_COLORS`, one in `tints`, and a contrast check.
- The public outline gains one fact about each unit, lesson and chapter: its colour's name. It is presentation, not content, and `supabase/tests/22_content_colors.test.sql` records that a visitor reads it.
- The choice in the admin panel is a row of keys in the colours themselves. The chosen key carries a tick and its name is written beside the label, so the choice never rests on colour alone.
- The catalog kept on the phone changed shape (`CATALOG_CACHE_VERSION` 4): an update drops the old copy instead of reading it as the new one.
- A colour chosen while making a unit, lesson or chapter is saved in a second step after the group is made. If only that step fails, the group stays without a colour and no error is shown, because an error there would invite making the group twice; the colour is chosen again on the group's page.

## Addendum, 29 December 2026: a colour for the title

The owner asked for a text colour beside the background ("colour options including text and background"). `courses.text_color` and `sections.text_color` hold a name from the same list, in the same way (`20261229000300_text_colors.sql`), and the tree functions carry it as their last column. A title takes its colour's `ink`, the shade already used for icons on a tint. Every `ink` was checked against every background a title can sit on: the plain surfaces and each colour's `soft`, in both themes. The lowest is 5.9:1 (yellow's ink in the light theme), so any pair of background and title colour can be read, and the form needs no rule against a pair. A filled face (a cover without a picture) keeps its white legend. The phone's copy of the catalog changed shape again (`CATALOG_CACHE_VERSION` 5).
