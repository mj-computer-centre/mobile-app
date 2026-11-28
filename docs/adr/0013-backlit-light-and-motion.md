# 0013 — The keyboard switched on: light and motion

**Status:** Accepted, 28 Nov 2026. Changes rule 3 of [ADR 0010](0010-design-system-of-keys.md) ("only keys move").

## Context

The first design system (ADR 0010) was deliberately still: flat keys, flat surfaces, no entrance animations. Shown the live site, the owner's side called it "an old generic platform" and asked for motion graphics, animated backgrounds and a modern feel on both the website and the app. The students who use it are young and on cheap Android phones.

## Decision

- **Keep the idea, turn the lights on.** The things you press are still keys. Now the keyboard is backlit: filled keys carry a cobalt-into-violet gradient (marigold for the Enter key) and a soft light under them, and pages open on a **stage**, a dark area lit by that backlight in both themes. Motion comes from what a keyboard and a screen do (a press, a ripple of light, a cursor, typing), not from decoration borrowed from elsewhere.
- **One motion graphic, grounded in the subject.** The website's home page and the sign-in screen show a backlit keyboard that types the headline: the course names from the database, then what every course has. The key for each letter goes down and lights up as the letter appears, and the backlight crosses the board in a wave.
- **The rest answers the person or the data.** A press sends light across a key. A screen's content arrives once, together. Course cards arrive in order. Figures count up to their value. A progress bar fills. A loading placeholder shimmers. The chosen tab pops into its pill. A test that can be taken now carries a live light. Passing a test bursts a handful of keys. The Enter key catches the light every few seconds.
- **Reanimated's keyframe animations, transform and opacity only.** `react-native-reanimated` was already a dependency. Its CSS-style animations run off the JavaScript thread on Android and become real CSS on the web, from one description (`ui/motion.ts`). Nothing that moves by itself is laid out again while it moves. Gradients and glows are `backgroundImage` and `boxShadow`, which React Native 0.88 draws natively.
- **It can always stand still.** Every moving component asks `useMotion()` and renders its resting state when the person has asked for less motion. Screens tell the stage and the keyboard when another screen is in front (`useIsFocused`), and they pause.

## Alternatives considered

- **Drifting gradient blobs and glass cards everywhere.** The common "modern" kit; it would have made the centre look like every other template. The stage's lights are kept few and behind one subject.
- **Fade-and-slide on every section and a hover effect on every card.** Motion with nothing to say. Sections of the public site do arrive when scrolled to, because the client asked for a page that moves, but each other effect is tied to an action or to data.
- **Lottie or video for the hero.** A fixed film cannot type the centre's own course names, and it adds a native module and megabytes.
- **Plain CSS on the web and React Native's Animated on phones.** Two descriptions of every animation to keep in step.

## Consequences

- The website's first load is about 140 KB larger (gzip): Reanimated's web code. It is cached afterwards. The Android app is not affected, since its code is installed with it.
- None of this has been run on a real Android phone yet. The pieces are ones the installed versions document (keyframes with percentage translate, `backgroundImage` gradients, `boxShadow`), but smoothness on a low-end phone must be checked before release (DSN-04, [TESTING.md](../TESTING.md)).
- New visual rules: the stage is the only place for ambient motion; a screen has one accent key, and only that key shines; a new moving thing needs a resting state and a reason.
