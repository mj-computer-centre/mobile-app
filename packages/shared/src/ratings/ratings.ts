/**
 * Stars for a video: one to five from each student. Everyone sees the average and how many gave
 * stars; nobody sees who gave what (the database hands out only these three numbers).
 */
export const MAX_STARS = 5;

export interface VideoRating {
  /** The average, to two decimals; null while nobody has given stars. */
  average: number | null;
  /** How many people gave stars. */
  ratings: number;
  /** The stars this person gave; null when they gave none. */
  mine: number | null;
}

export const NO_RATING: VideoRating = { average: null, ratings: 0, mine: null };

/** The database answers with one row; PostgREST sends numerics as numbers or strings. */
export function toVideoRating(
  row:
    | { average: number | string | null; ratings: number | null; mine: number | null }
    | null
    | undefined,
): VideoRating {
  if (!row) return NO_RATING;
  const average = row.average === null ? null : Number(row.average);
  const ratings = row.ratings ?? 0;
  return {
    average: average !== null && Number.isFinite(average) && ratings > 0 ? average : null,
    ratings,
    mine: row.mine !== null && row.mine >= 1 && row.mine <= MAX_STARS ? row.mine : null,
  };
}

/** "4.5": one decimal, the way a rating is read. */
export function formatStars(average: number): string {
  return average.toFixed(1);
}

/** "4.5 out of 5 · 23 students", "5.0 out of 5 · 1 student"; empty while there are no stars. */
export function ratingLine(rating: Pick<VideoRating, 'average' | 'ratings'>): string {
  if (rating.average === null || rating.ratings === 0) return '';
  const people = `${rating.ratings} student${rating.ratings === 1 ? '' : 's'}`;
  return `${formatStars(rating.average)} out of ${MAX_STARS} · ${people}`;
}

/** What the person sees under the stars once they have given some. */
export function myStarsLine(stars: number): string {
  return `You gave ${stars} star${stars === 1 ? '' : 's'}. Press a star to change it.`;
}

/**
 * What the screen shows the moment a star is pressed, before the database answers: the
 * average and count moved by this one person's change.
 */
export function withMyStars(rating: VideoRating, stars: number | null): VideoRating {
  const total = (rating.average ?? 0) * rating.ratings - (rating.mine ?? 0) + (stars ?? 0);
  const ratings = rating.ratings - (rating.mine === null ? 0 : 1) + (stars === null ? 0 : 1);
  return {
    average: ratings > 0 ? Math.round((total / ratings) * 100) / 100 : null,
    ratings,
    mine: stars,
  };
}
