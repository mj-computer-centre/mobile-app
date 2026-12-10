/**
 * Notices on Home: what the centre wants every student to read first ("Today's class", "Update
 * the app"). Staff write them in the admin panel (table `home_notices`); the database decides
 * who may read which, and the app shows what it is given inside the greeting on Home.
 */
import { formatDateTime } from '../datetime/format';
import type { TableRow } from '../db';

/** How a notice looks: its icon and colour. The app's own, so a notice cannot bring its own. */
export const NOTICE_KINDS = ['info', 'class', 'important', 'update'] as const;
export type NoticeKind = (typeof NOTICE_KINDS)[number];

export const NOTICE_KIND_NAMES: Record<NoticeKind, string> = {
  info: 'Notice',
  class: 'Class',
  important: 'Important',
  update: 'App update',
};

/** Where a notice shows. An "update the app" notice means nothing in a browser. */
export const NOTICE_AUDIENCES = ['all', 'app', 'web'] as const;
export type NoticeAudience = (typeof NOTICE_AUDIENCES)[number];

export const NOTICE_AUDIENCE_NAMES: Record<NoticeAudience, string> = {
  all: 'Everywhere',
  app: 'App only',
  web: 'Website only',
};

/** What a notice's button opens. */
export const NOTICE_LINK_KINDS = ['none', 'store', 'course', 'url'] as const;
export type NoticeLinkKind = (typeof NOTICE_LINK_KINDS)[number];

export const NOTICE_LINK_NAMES: Record<NoticeLinkKind, string> = {
  none: 'No button',
  store: 'Update the app',
  course: 'A course',
  url: 'A web link',
};

export type NoticeLink =
  | { kind: 'none' }
  /** The app's page on the Play Store. */
  | { kind: 'store' }
  | { kind: 'course'; courseId: string }
  | { kind: 'url'; url: string };

export interface HomeNotice {
  id: string;
  title: string;
  body: string;
  kind: NoticeKind;
  link: NoticeLink;
  /** The words the centre chose for the button; null uses `noticeButtonLabel`'s own. */
  linkLabel: string | null;
  audience: NoticeAudience;
  /** Students stop seeing it at this time; null stays until staff switch it off. */
  endsAt: string | null;
  isActive: boolean;
  /**
   * Written with a look, a place or a button this build does not know (a newer build's). It is
   * shown as the plainest this build has, and must not be saved from here: saving would write
   * the plain values over the ones this build could not read.
   */
  needsNewerApp: boolean;
}

export type HomeNoticeRow = Pick<
  TableRow<'home_notices'>,
  | 'id'
  | 'title'
  | 'body'
  | 'kind'
  | 'link_kind'
  | 'course_id'
  | 'link_url'
  | 'link_label'
  | 'audience'
  | 'ends_at'
  | 'is_active'
>;

/** The columns the app asks for, in one place for the student's read and the admin's. */
export const HOME_NOTICE_FIELDS =
  'id, title, body, kind, link_kind, course_id, link_url, link_label, audience, ends_at, is_active';

function knows(list: readonly string[], value: string): boolean {
  return list.includes(value);
}

function oneOf<T extends string>(list: readonly T[], value: string, fallback: T): T {
  return knows(list, value) ? (value as T) : fallback;
}

function toLink(row: HomeNoticeRow): NoticeLink {
  if (row.link_kind === 'store') return { kind: 'store' };
  // A notice whose course was deleted keeps its words and loses its button.
  if (row.link_kind === 'course' && row.course_id) {
    return { kind: 'course', courseId: row.course_id };
  }
  if (row.link_kind === 'url' && row.link_url && /^https:\/\/\S+$/.test(row.link_url)) {
    return { kind: 'url', url: row.link_url };
  }
  return { kind: 'none' };
}

/**
 * A row as the screens use it. A look, a place or a link this build does not know (one added
 * by a newer build) falls back to the plainest: an ordinary notice, shown everywhere, with no
 * button.
 */
export function toHomeNotice(row: HomeNoticeRow): HomeNotice {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    kind: oneOf(NOTICE_KINDS, row.kind, 'info'),
    link: toLink(row),
    linkLabel: row.link_label?.trim() || null,
    audience: oneOf(NOTICE_AUDIENCES, row.audience, 'all'),
    endsAt: row.ends_at,
    isActive: row.is_active,
    needsNewerApp:
      !knows(NOTICE_KINDS, row.kind) ||
      !knows(NOTICE_AUDIENCES, row.audience) ||
      !knows(NOTICE_LINK_KINDS, row.link_kind),
  };
}

/** The app's own words for each kind of button, used when the centre typed none. */
export const NOTICE_BUTTON_LABELS: Record<Exclude<NoticeLinkKind, 'none'>, string> = {
  store: 'Update the app',
  course: 'Open the course',
  url: 'Open',
};

/** The words on a notice's button; null when it has none. */
export function noticeButtonLabel(notice: Pick<HomeNotice, 'link' | 'linkLabel'>): string | null {
  if (notice.link.kind === 'none') return null;
  return notice.linkLabel ?? NOTICE_BUTTON_LABELS[notice.link.kind];
}

/** Home shows this many at most, so the greeting never grows into a page of its own. */
export const MAX_NOTICES_ON_HOME = 3;

function hasEnded(notice: Pick<HomeNotice, 'endsAt'>, now: number): boolean {
  return notice.endsAt !== null && Date.parse(notice.endsAt) <= now;
}

/**
 * The notices Home shows in one place (the Android app, or the website), in the centre's order:
 * those that are on, have not ended and are meant for that place, the first few of them. The
 * database already leaves out what is off or over; this also covers a notice that ends while
 * the app is open.
 */
export function noticesFor(
  notices: readonly HomeNotice[],
  place: 'app' | 'web',
  now: number,
): HomeNotice[] {
  return notices
    .filter(
      (notice) =>
        notice.isActive &&
        !hasEnded(notice, now) &&
        (notice.audience === 'all' || notice.audience === place),
    )
    .slice(0, MAX_NOTICES_ON_HOME);
}

export type NoticeStanding = 'showing' | 'partly' | 'off' | 'ended' | 'crowded';

/**
 * Where a notice stands, for the admin's list: showing to students, switched off, past its end
 * time, or on but pushed out because Home only shows the first few. The app and the website
 * each count their own first few (a notice for the app only takes no place on the website), so
 * a notice meant for both can be showing in one and pushed out of the other: `partly`.
 */
export function noticeStanding(
  notice: HomeNotice,
  all: readonly HomeNotice[],
  now: number,
): { standing: NoticeStanding; line: string } {
  if (!notice.isActive) return { standing: 'off', line: 'Off: students do not see it' };
  if (notice.endsAt !== null && hasEnded(notice, now)) {
    return { standing: 'ended', line: `Ended ${formatDateTime(notice.endsAt)}` };
  }
  const shown = (place: 'app' | 'web') =>
    noticesFor(all, place, now).some((item) => item.id === notice.id);
  const meantFor: ('app' | 'web')[] =
    notice.audience === 'all' ? ['app', 'web'] : [notice.audience];
  const showingIn = meantFor.filter(shown);
  const until = notice.endsAt ? ` until ${formatDateTime(notice.endsAt)}` : '';
  const onlyFirst = `only the first ${MAX_NOTICES_ON_HOME} show`;
  const remedy = 'Move it up, or switch one off.';
  if (showingIn.length === 0) {
    return { standing: 'crowded', line: `Not on Home: ${onlyFirst}. ${remedy}` };
  }
  if (showingIn.length < meantFor.length) {
    return {
      standing: 'partly',
      line: showingIn.includes('web')
        ? `Showing on the website${until}, but not in the app: ${onlyFirst} there. ${remedy}`
        : `Showing in the app${until}, but not on the website: ${onlyFirst} there. ${remedy}`,
    };
  }
  const where =
    notice.audience === 'app'
      ? 'in the app'
      : notice.audience === 'web'
        ? 'on the website'
        : 'on Home';
  return { standing: 'showing', line: `Showing ${where}${until}` };
}
