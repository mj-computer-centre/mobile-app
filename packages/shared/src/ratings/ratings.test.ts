import { describe, expect, it } from 'vitest';

import {
  formatStars,
  myStarsLine,
  NO_RATING,
  ratingLine,
  toVideoRating,
  withMyStars,
} from './ratings';

describe('toVideoRating', () => {
  it('reads the row the database answers with', () => {
    expect(toVideoRating({ average: '4.50', ratings: 2, mine: 5 })).toEqual({
      average: 4.5,
      ratings: 2,
      mine: 5,
    });
    expect(toVideoRating({ average: 3, ratings: 1, mine: null })).toEqual({
      average: 3,
      ratings: 1,
      mine: null,
    });
  });

  it('has no average while nobody gave stars, or when there is no row', () => {
    expect(toVideoRating({ average: null, ratings: 0, mine: null })).toEqual(NO_RATING);
    expect(toVideoRating(undefined)).toEqual(NO_RATING);
    expect(toVideoRating(null)).toEqual(NO_RATING);
  });

  it('does not show stars outside one to five as mine', () => {
    expect(toVideoRating({ average: 4, ratings: 1, mine: 9 }).mine).toBeNull();
  });
});

describe('the lines under the stars', () => {
  it('says the average and how many', () => {
    expect(ratingLine({ average: 4.46, ratings: 23 })).toBe('4.5 out of 5 · 23 students');
    expect(ratingLine({ average: 5, ratings: 1 })).toBe('5.0 out of 5 · 1 student');
    expect(ratingLine({ average: null, ratings: 0 })).toBe('');
    expect(formatStars(3)).toBe('3.0');
  });

  it('says what this person gave', () => {
    expect(myStarsLine(1)).toBe('You gave 1 star. Press a star to change it.');
    expect(myStarsLine(4)).toBe('You gave 4 stars. Press a star to change it.');
  });
});

describe('withMyStars', () => {
  it('adds a first rating', () => {
    expect(withMyStars(NO_RATING, 4)).toEqual({ average: 4, ratings: 1, mine: 4 });
    expect(withMyStars({ average: 2, ratings: 1, mine: null }, 5)).toEqual({
      average: 3.5,
      ratings: 2,
      mine: 5,
    });
  });

  it('changes a rating without counting the person twice', () => {
    expect(withMyStars({ average: 3.5, ratings: 2, mine: 5 }, 1)).toEqual({
      average: 1.5,
      ratings: 2,
      mine: 1,
    });
  });

  it('takes a rating back', () => {
    expect(withMyStars({ average: 3.5, ratings: 2, mine: 5 }, null)).toEqual({
      average: 2,
      ratings: 1,
      mine: null,
    });
    expect(withMyStars({ average: 4, ratings: 1, mine: 4 }, null)).toEqual(NO_RATING);
  });
});
