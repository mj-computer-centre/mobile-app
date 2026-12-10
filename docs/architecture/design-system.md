# Design system

Everything visual comes from `apps/mobile/src/ui`: tokens in `theme.ts`, components in `components/`. Screens import from `@/ui` only and never define colours, font sizes or spacing of their own.

## The idea

Students come to the centre to learn the keyboard, so **the things you press are keys**, and the keyboard is **switched on**. A key has a face and a darker edge below it, the face goes down onto the edge when pressed, and filled keys are lit from behind. Buttons, course tiles, answer options, the question grid of a test and the days of the date picker are all the same shape (`Key`).

- **The stage** (`hero`, `Stage`) is where a page opens: a dark area lit by the keyboard's backlight, the same in both themes. The website's top section and top bar, the sign-in panel, the Home greeting, a test's result, the footer.
- **Cobalt running into violet** (`primary`, `gradients.primary`) is what can be chosen: links, selected tabs, ordinary buttons.
- **Marigold** (`accent`, `gradients.accent`) is the Enter key: the one action a screen most wants taken.
- The page is a cool paper white (`background`); dark mode is a deep ink night. Both sets live side by side in `theme.ts`.

The mark (chosen by the owner, November 2026) is the marigold **MJCC key wearing a graduation cap, with a computer screen on it** that shows MJCC. It is one drawing, rendered to every picture in `apps/mobile/assets/images`: the icon, the adaptive icon layers (and the one-colour themed icon), the splash mark, the favicon, and `brand-mark.png`, which `BrandMark` shows in the app and on the website (a copy in `public/` is the website's loading mark). `BrandMark`'s `size` is the key's width; the cap makes it about 1.36 times as tall. To rebrand: change the palette in `theme.ts`, `BRAND_INK` in `app.config.ts` and the colours in `public/index.html`, and replace those pictures at the same sizes.

## Rules

1. **One accent button per screen**, for its main action (Start learning, Start test, Submit). `primary` for ordinary confirming actions (Save, Add), `secondary` for the rest, `danger` for deleting, `ghost` for cancel and close. Admin screens do not use `accent`.
2. **Keys for actions, ruled lists for content.** Rows that belong together sit on one surface with hairlines between them (`ListGroup` + `ListRow`). Not a card per row, and no card inside a card. Most page content sits straight on the background.
3. **Motion has a reason.** See [Light and motion](#light-and-motion): things move because they were pressed, because they have just arrived, or because they are live. Ambient motion belongs to the stage only.
4. **Real numbers only.** The website's counts come from the database (`public_site_stats`). No invented figures or testimonials.
5. **Plain words.** Sentence case. No all-capitals labels above headings, no jargon, no emoji as icons. A button says what it does ("Save changes", not "Submit"); an empty screen says what will appear and why it is empty.
6. **Both themes.** Every colour is a theme token (`useTheme().colors`). The only literals are white on pictures and on a course's own tint. The colour the centre gives a course, unit, lesson or chapter is a name, never a shade: `useTint(name)` returns its shades for the theme in use ([ADR 0017](../adr/0017-named-colours.md)), and writing on a tinted surface stays `text` and `textMuted`.
7. **Loading has a shape.** First loads of lists and grids show skeletons (`SkeletonRows`, `CourseGridSkeleton`) in the layout that is coming. A refetch keeps the old content on screen.
8. **The keyboard never covers what is being typed.** Forms live on a `Screen` or in a `Sheet`, and both leave room for the keyboard by themselves (`useKeyboardOverlap`): do not add `KeyboardAvoidingView`, and do not put a form in a bare `ScrollView` or React Native's `Modal`.
9. **A notice holds one run of words.** `Notice`'s children are a single string (use a blank line inside it for a second paragraph); separate pieces of text inside it are an error on the phone.

## Light and motion

Decided in [ADR 0013](../adr/0013-backlit-light-and-motion.md). Tokens are in `ui/theme.ts` (`gradients`, `glows`) and `ui/motion.ts` (`motion`, `keyframes`, `useMotion`).

| What moves                                                         | When                                                                    | With                                             |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------- | ------------------------------------------------ |
| The backlit keyboard types a headline; its light crosses in a wave | The home page and sign-in, on the stage                                 | `BacklitKeyboard`, `useTypewriter`               |
| Three soft lights drift                                            | On a stage                                                              | `Stage`                                          |
| Light spreads across a key                                         | It is pressed                                                           | `Key` (built in)                                 |
| A band of light crosses a surface, then rests                      | The screen's one accent button; a course panel with no picture          | `Shine` (built into `Button`)                    |
| Content comes up into view                                         | A screen opens; cards in a grid, in order; a public section scrolled to | `Screen` (built in), `Reveal`, `Section arrives` |
| A number counts up; a bar fills                                    | A figure arrives from the database                                      | `Stat`, `useCountUp`, `ProgressBar`              |
| A band of light crosses a placeholder                              | Something is loading                                                    | `Skeleton`                                       |
| A small light breathes                                             | A test can be taken now                                                 | `PulseDot`                                       |
| A handful of keys fly out                                          | The student passed a test                                               | `KeyBurst` (tests)                               |
| The chosen tab pops into its pill                                  | A tab is chosen                                                         | `TabIcon` (app shell)                            |

Rules for anything new that moves:

1. **Give it a resting state.** Ask `useMotion()` and render the still version when `reduced` is true. Check it with the browser's "reduce motion" setting.
2. **Transform and opacity only**, as a keyframe animation from `ui/motion.ts` on a Reanimated view. Nothing is measured or laid out again while it moves, so it stays smooth on a cheap phone and becomes plain CSS on the web. A distance that depends on size is written as a percentage of the moving thing.
3. **Ambient motion lives on the stage**, and stops when the screen is not in front: pass `paused={!useIsFocused()}` to `Stage` and `BacklitKeyboard`.
4. **One thing shines per screen:** the accent button. Do not add a second `Shine` next to it.
5. **Light is a token.** Gradients and glows come from `gradients` and `glows`; a clear end of a gradient is the same colour at zero alpha, never `transparent` (Android fades that through grey).

## Type

Anek Latin (Ek Type, Mumbai) carries what the app itself says: headings, buttons, tabs, numbers and key legends. What people read and write (lesson titles, names, notes, body text) stays in the phone's own font, which also covers Hindi.

Each weight is its own family (`fonts.display`, `fonts.heading`, `fonts.label`), loaded in `app-shell/fonts.ts`. Styles choose a family and never set `fontWeight` alongside it: Android would fake a bolder cut on top of the real one. Use `AppText` variants (`hero`, `display`, `title`, `heading`, `subheading`, `body`, `bodyStrong`, `label`, `caption`, `tag`, `numeral`) rather than font sizes.

## Spacing

`spacing` has distinct steps so closeness carries meaning: rows sit closer than groups, groups closer than sections. `Screen` puts sections `spacing.xl` apart; inside a section use `spacing.md`. Screen edges are `spacing.lg` on a phone.

## Components

| Need                                    | Use                                                                                                                                                              |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A page                                  | `Screen` (`width="wide"` for grids; `bottomBar` for pinned actions)                                                                                              |
| The lit top of a page                   | `Stage`; on a public page `PageStage` from `features/site`                                                                                                       |
| A public web page                       | `SiteBody` / `SitePage` and `Section` from `features/site`                                                                                                       |
| An action                               | `Button`; `IconButton` for icon-only tools (always with a `label`)                                                                                               |
| A key that is not a button              | `Key` (any content), `KeyCap` (a legend: option letter, number, the mark)                                                                                        |
| Rows that belong together               | `ListGroup` + `ListRow`, `Divider`                                                                                                                               |
| One self-contained thing                | `Card` (sparingly)                                                                                                                                               |
| A heading over a block                  | `SectionHeader` (`large` on public pages)                                                                                                                        |
| Two to five views of one list           | `SegmentedControl`; a segment can carry a count (`detail`), which goes under the label on a phone (`stacked`)                                                    |
| The halves of one page (Tests / Series) | `PageTabs`: icon, label and count; bigger than `SegmentedControl`, so the two never look alike on one screen                                                     |
| A search over a list                    | `SearchField`: magnifying glass, a placeholder saying what can be searched, a clear button; no label above                                                       |
| A place in a ranking                    | `PlaceMedal`: gold, silver and bronze medals (`medalGold`, `medalSilver`, `medalBronze` and their `…Soft` discs) for 1 to 3, a number after                      |
| A small job over the page               | `Sheet` (never React Native's `Modal` directly). Its body scrolls by itself when it has less room than it needs; a `tall` sheet lays out its own list            |
| A message about the page                | `Notice` (tone: primary, success, warning, danger)                                                                                                               |
| One choice among a few, in words        | `ChoiceKeys`: a row of keys that wraps, for choices too long for a `SegmentedControl` on a phone (a notice's look, a document's branch)                          |
| Something live now                      | `colors.live` with `onLive` (the same red in both themes, on the stage and on pictures); `LiveBadge` in `features/live` draws the mark; `PulseDot` for the light |
| A status word                           | `Badge` (with `tint`, filled in a course's or unit's own colour)                                                                                                 |
| A course's or unit's own colour         | `useTint(name)` for its shades; `IconChip`, `Badge` and `Key` take a `tint`                                                                                      |
| A number with what it counts            | `Stat`                                                                                                                                                           |
| Text, switches, dates                   | `TextField` / `FormTextField`, `SwitchRow`, `DateTimeField`                                                                                                      |
| A person                                | `Avatar`                                                                                                                                                         |
| Loading, empty, failed                  | `Skeleton`, `SkeletonRows`, `LoadingState`, `EmptyState`, `ErrorState`                                                                                           |
| Pictures                                | `Thumbnail` (16:9, optional corner caption), `CourseCover` (in catalog)                                                                                          |
| The centre's mark and name              | `BrandMark`, `BrandLockup`                                                                                                                                       |

Feature-specific pieces live in their feature: `CourseCard`, `UnitList`, `LessonRow` (catalog); `CalendarLeaf`, `TestRow`, `NextTestCard`, `OptionKey`, `Scorecard`, `KeyBurst`, `ReviewQuestionCard` (tests); `PageStage`, `SiteTopBar`, `SiteFooter` (site).

## Layout

`useLayout().isWide` (window width ≥ 900) switches from the phone layout to the desktop one. The same list of tabs is drawn three ways (`app/(tabs)/_layout.tsx`): the bottom bar on a phone, a sidebar on a wide screen, and the public website's top bar for a visitor who has not signed in.

## Accessibility

Everything that moves by itself stands still for people who have asked their phone or browser for less motion, and nothing flashes. Tap targets are at least 44 points high. Icon-only buttons carry a label. Keys used as choices announce `radio` and their selected state. Focus is visible on the web (keys draw an outline). Text scales with the system setting; rows grow instead of clipping.
