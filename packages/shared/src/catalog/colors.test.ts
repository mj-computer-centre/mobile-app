import { describe, expect, it } from 'vitest';

import { CONTENT_COLOR_NAME, CONTENT_COLOR_NAMES, CONTENT_COLORS, toContentColor } from './colors';

describe('content colours', () => {
  it('names every colour on the list, for the admin panel', () => {
    expect(Object.keys(CONTENT_COLOR_NAMES).sort()).toEqual([...CONTENT_COLORS].sort());
  });

  it('uses names the database accepts: one lower-case word', () => {
    // The check on courses.color and sections.color (20261206000100_content_colors.sql).
    for (const color of CONTENT_COLORS) expect(color).toMatch(CONTENT_COLOR_NAME);
    expect('#2F45E3').not.toMatch(CONTENT_COLOR_NAME);
    expect('Blue').not.toMatch(CONTENT_COLOR_NAME);
  });

  it('reads a colour it knows, and takes anything else as no colour', () => {
    expect(toContentColor('teal')).toBe('teal');
    expect(toContentColor(null)).toBeNull();
    expect(toContentColor(undefined)).toBeNull();
    expect(toContentColor('')).toBeNull();
    expect(toContentColor('magenta')).toBeNull();
    expect(toContentColor('Teal')).toBeNull();
  });
});
