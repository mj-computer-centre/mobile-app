/**
 * Google Drive links for the centre's documents: reading the link the centre pasted, building
 * the one address the app's reader opens, and deciding which pages that reader may load.
 *
 * The database keeps only a kind and an id (never the pasted link), and `drivePreviewUrl` is the
 * only way an address is made from them: a document can open Drive's own preview page and
 * nothing else. `isAllowedDocumentRequest` then keeps the reader on that page. The preview has
 * no download button; the "open in a new window" button on it leads to Drive's full page, which
 * has one, and that is exactly the navigation refused here.
 */
export const DRIVE_KINDS = ['file', 'document', 'spreadsheet', 'presentation'] as const;
export type DriveKind = (typeof DRIVE_KINDS)[number];

export interface DriveLink {
  kind: DriveKind;
  id: string;
}

/** What the centre sees beside a document, and under the link field once it is understood. */
export const DRIVE_KIND_NAMES: Record<DriveKind, string> = {
  file: 'File on Drive',
  document: 'Google Doc',
  spreadsheet: 'Google Sheet',
  presentation: 'Google Slides',
};

export const DRIVE_ID = /^[A-Za-z0-9_-]{10,100}$/;

const DOCS_KINDS: Record<string, DriveKind> = {
  document: 'document',
  spreadsheets: 'spreadsheet',
  presentation: 'presentation',
};
const DOCS_PATHS: Record<DriveKind, string> = {
  file: 'file',
  document: 'document',
  spreadsheet: 'spreadsheets',
  presentation: 'presentation',
};

export type DriveLinkProblem = 'empty' | 'not_drive' | 'folder' | 'unsupported';

export const DRIVE_LINK_PROBLEMS: Record<DriveLinkProblem, string> = {
  empty: 'Paste the link from Google Drive.',
  not_drive: 'This is not a Google Drive link. In Drive, open Share and press “Copy link”.',
  folder:
    'This link is a folder. Add one file at a time: open the file in Drive, then Share → Copy link.',
  unsupported:
    'This kind of Google link cannot be shown. Paste the link of a file, Doc, Sheet or Slides.',
};

function parts(url: string): { host: string; segments: string[]; query: string } | null {
  const match = /^https?:\/\/([^/?#]+)([^?#]*)(?:\?([^#]*))?/i.exec(url.trim());
  // A plain host name only. A browser reads "user@host", "host:port" and a backslash in ways a
  // simple reading does not, so an address with any of them is not understood at all.
  if (!match?.[1] || !/^[a-z0-9.-]+$/i.test(match[1]) || /[\\\s]/.test(url.trim())) return null;
  return {
    host: match[1].toLowerCase(),
    // "/u/0" (which Google account the browser was using) can sit anywhere near the front.
    segments: (match[2] ?? '').split('/').filter((part, index, all) => {
      if (part === '') return false;
      if (part === 'u' && /^\d+$/.test(all[index + 1] ?? '')) return false;
      return !(all[index - 1] === 'u' && /^\d+$/.test(part));
    }),
    query: match[3] ?? '',
  };
}

/**
 * Understands the Drive links people paste: a file's share link, a Doc, Sheet or Slides link,
 * and the older `open?id=` form. Returns what is wrong when it is not one of those.
 */
export function readDriveLink(url: string): DriveLink | DriveLinkProblem {
  if (url.trim() === '') return 'empty';
  const link = parts(url);
  if (!link) return 'not_drive';
  const { host, segments, query } = link;
  const ok = (kind: DriveKind, id: string | null | undefined): DriveLink | DriveLinkProblem =>
    id && DRIVE_ID.test(id) ? { kind, id } : 'not_drive';

  if (host === 'drive.google.com') {
    if (segments[0] === 'file' && segments[1] === 'd') return ok('file', segments[2]);
    if (segments.includes('folders') || segments[0] === 'embeddedfolderview') return 'folder';
    if (segments[0] === 'open' || segments[0] === 'uc')
      return ok('file', /(?:^|&)id=([^&]+)/.exec(query)?.[1]);
    return 'not_drive';
  }
  if (host === 'docs.google.com') {
    const kind = DOCS_KINDS[segments[0] ?? ''];
    if (!kind) return 'unsupported';
    // "d/e/2PACX…" is a page published to the web, which has no preview page.
    if (segments[1] !== 'd' || segments[2] === 'e') return 'unsupported';
    return ok(kind, segments[2]);
  }
  return 'not_drive';
}

export function parseDriveLink(url: string): DriveLink | null {
  const read = readDriveLink(url);
  return typeof read === 'string' ? null : read;
}

function host(kind: DriveKind): string {
  return kind === 'file' ? 'drive.google.com' : 'docs.google.com';
}

/** The one page the reader opens: Drive's preview, which shows the file and has no download. */
export function drivePreviewUrl(link: DriveLink): string {
  return `https://${host(link.kind)}/${DOCS_PATHS[link.kind]}/d/${link.id}/preview`;
}

/**
 * The pages that are the preview. A Doc has two: on a phone Google sends its preview on to the
 * plain page it keeps for phones, which has no download either.
 */
const PREVIEW_PAGES: Record<DriveKind, readonly string[]> = {
  file: ['preview'],
  document: ['preview', 'mobilebasic'],
  spreadsheet: ['preview'],
  presentation: ['preview'],
};

/** Drive's own page for the item, for staff: where its sharing is changed. Never for students. */
export function driveManageUrl(link: DriveLink): string {
  return `https://${host(link.kind)}/${DOCS_PATHS[link.kind]}/d/${link.id}/${link.kind === 'file' ? 'view' : 'edit'}`;
}

export interface DocumentNavigationRequest {
  url: string;
  isTopFrame?: boolean | undefined;
}

const BLANK_PAGES = new Set(['about:blank', 'about:srcdoc']);
// What Drive's preview loads inside itself: its own pages, the file's bytes, a video player.
const GOOGLE_HOSTS =
  /(^|\.)(google\.com|googleusercontent\.com|gstatic\.com|googleapis\.com|youtube\.com|youtube-nocookie\.com|googlevideo\.com)$/;
// Addresses that hand over the file itself, whichever frame asks.
const TAKES_THE_FILE = /\/(export|download|uc|pub)([/?;]|$)|[?&]export=/i;

/**
 * Whether the document reader may load this page. Anything not allowed is cancelled.
 *
 * - The top frame may only show the document's own preview page (Drive adds its own query to
 *   it, so the query is not compared; a Doc's preview is two pages, see PREVIEW_PAGES), or a
 *   blank page.
 * - Inner frames may load Google's pages over https, never an address that downloads or
 *   exports the file.
 * - Sign-in pages, Drive's full page, and other schemes (intent:, market:) are all refused. A
 *   file that is not shared with "Anyone with the link" asks for sign-in, so it does not open:
 *   `needsSignIn` tells the screen to say that.
 *
 * When a platform does not say whether a request is for the top frame, it is treated as one.
 */
export function isAllowedDocumentRequest(
  request: DocumentNavigationRequest,
  link: DriveLink,
): boolean {
  if (BLANK_PAGES.has(request.url)) return true;
  const target = parts(request.url);
  if (!target || !/^https:\/\//i.test(request.url.trim())) return false;
  const path = `/${target.segments.join('/')}`;

  if (request.isTopFrame !== false) {
    const item = `/${DOCS_PATHS[link.kind]}/d/${link.id}/`;
    return (
      target.host === host(link.kind) &&
      PREVIEW_PAGES[link.kind].some((page) => path === `${item}${page}`)
    );
  }
  if (!GOOGLE_HOSTS.test(target.host)) return false;
  // Read the way a server would: "%78" is "x".
  let asked = `${path}?${target.query}`;
  try {
    asked = decodeURIComponent(asked);
  } catch {
    return false;
  }
  return !TAKES_THE_FILE.test(asked);
}

/** True for Google's sign-in pages: what a file that is not shared with everyone leads to. */
export function needsSignIn(url: string): boolean {
  const target = parts(url);
  return target?.host === 'accounts.google.com';
}
