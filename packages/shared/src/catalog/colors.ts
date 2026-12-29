/**
 * The colours the centre can give a course, unit, lesson or chapter, as a background and as
 * the colour of its title.
 *
 * The database holds the colour's name. The shades behind each name live in the app's theme,
 * one set for the light theme and one for the dark, so a colour stays readable in both
 * (docs/adr/0017-named-colours.md). Adding a colour means adding it here and in the theme; no
 * migration.
 */
export const CONTENT_COLORS = [
  'blue',
  'teal',
  'green',
  'yellow',
  'orange',
  'red',
  'pink',
  'violet',
] as const;

export type ContentColor = (typeof CONTENT_COLORS)[number];

/**
 * What the database accepts as a colour's name (the checks on `color` and `text_color` of
 * courses and sections): one lower-case word. Wider than the list above on purpose, so that a
 * colour added later needs no migration.
 */
export const CONTENT_COLOR_NAME = /^[a-z]{2,16}$/;

/** As the admin panel names them. */
export const CONTENT_COLOR_NAMES: Record<ContentColor, string> = {
  blue: 'Blue',
  teal: 'Teal',
  green: 'Green',
  yellow: 'Yellow',
  orange: 'Orange',
  red: 'Red',
  pink: 'Pink',
  violet: 'Violet',
};

/**
 * What the database holds, as a colour this build knows. Null for no colour, and for a name
 * this build does not know: a colour added by a newer build shows as none on an older one.
 *
 * This is for showing. A form keeps the name as it is stored (a string), so that saving some
 * other change from an older build does not wipe a colour that build cannot show.
 */
export function toContentColor(value: string | null | undefined): ContentColor | null {
  return (CONTENT_COLORS as readonly string[]).includes(value ?? '')
    ? (value as ContentColor)
    : null;
}
