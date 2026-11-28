// Google Play Console from the terminal: the Play Developer API, through a service account the
// owner invited in Play Console. Setup, limits and safety: docs/operations/play-console.md.
// It never prints the key or a token.
//
//   pnpm play check                                  the service account, and whether Play lets it in
//   pnpm play status                                 every track and its releases
//   pnpm play upload <app.aab> [--track internal] [--status draft] [--fraction 0.2] [--notes "…"]
//   pnpm play promote <from-track> <to-track> [--fraction 0.2] [--status draft] [--notes "…"]
//   pnpm play rollout <track> <0.5|complete|halt>    widen, finish or stop a staged rollout
//   pnpm play listing [lang]                         store listing text
//   pnpm play listing:set <lang> <listing.json>      any of title, shortDescription, fullDescription, video
//   pnpm play images <lang> <type>                   type: icon, featureGraphic, phoneScreenshots, …
//   pnpm play images:set <lang> <type> <file>...     replaces every picture of that type
//   pnpm play testers <track>                        Google Groups that may test (the API has no email lists)
//   pnpm play testers:set <track> <group@googlegroups.com>...
//   pnpm play reviews [--max 50]                     reviews with text, from the last week
//   pnpm play reply <review-id> "<text>"
//   pnpm play api <METHOD> <path> [json|@file.json] [--edit]   anything else the API offers
//
// Tracks: internal, alpha (closed testing), beta (open testing), production, or a custom track's
// name. Anything that writes to production also needs --production. Add --no-review when Play
// says changes cannot be sent for review automatically, then send them from Play Console.
// `api` paths are relative to applications/<package>/; {edit} becomes an open edit with --edit,
// {package} the package, and a full https:// address reaches the Reporting API (crashes, ANRs).
import { createSign } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const KEY_FILE =
  process.env.PLAY_SERVICE_ACCOUNT_KEY ?? join(homedir(), '.config/mjcc/play-service-account.json');
const API = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/';
const UPLOAD = 'https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/';
const SCOPES = [
  'https://www.googleapis.com/auth/androidpublisher',
  'https://www.googleapis.com/auth/playdeveloperreporting',
];
const STATUSES = ['draft', 'completed', 'inProgress', 'halted'];
const IMAGE_TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };

const { values: flags, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    package: { type: 'string', default: process.env.PLAY_PACKAGE ?? 'in.mjcccomputercentre.app' },
    track: { type: 'string', default: 'internal' },
    status: { type: 'string' },
    fraction: { type: 'string' },
    notes: { type: 'string' },
    lang: { type: 'string' },
    max: { type: 'string', default: '50' },
    edit: { type: 'boolean', default: false },
    production: { type: 'boolean', default: false },
    'no-review': { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h', default: false },
  },
});
const pkg = flags.package;

// Google's error messages are terse; these say what to do about the common ones.
const HINTS = [
  [
    /has not been used in project|is disabled/i,
    'Turn on the Google Play Android Developer API in the Google Cloud project that owns the service account.',
  ],
  [
    /caller does not have permission|insufficient permission/i,
    'Invite the service account in Play Console → Users and permissions and give it this app. A new invitation can take a few hours to start working.',
  ],
  [
    /package not found/i,
    `Play Console has no app ${pkg} this account can see: check the package name and the invitation, and that the first build was uploaded by hand in Play Console.`,
  ],
  [
    /only releases with status draft/i,
    'The app has never been released, so Play accepts only drafts: add --status draft, then roll the release out once from Play Console.',
  ],
  [
    /changesNotSentForReview/i,
    'Run it again with --no-review, then press "Send for review" in Play Console → Publishing overview.',
  ],
];

function fail(message) {
  throw new Error(message);
}

const print = (data) => console.log(JSON.stringify(data, null, 2));

function readKey() {
  let text;
  try {
    text = readFileSync(KEY_FILE, 'utf8');
  } catch {
    fail(`No service-account key at ${KEY_FILE}. See docs/operations/play-console.md.`);
  }
  if ((statSync(KEY_FILE).mode & 0o077) !== 0) {
    console.warn(`${KEY_FILE} can be read by other users of this Mac. Run: chmod 600 ${KEY_FILE}`);
  }
  const key = JSON.parse(text);
  if (key.type !== 'service_account' || !key.client_email || !key.private_key) {
    fail(`${KEY_FILE} is not a service-account key.`);
  }
  return key;
}

// The OAuth "JWT bearer" exchange: sign a one-hour claim with the key, trade it for a token.
async function accessToken() {
  const key = readKey();
  const tokenUri = key.token_uri ?? 'https://oauth2.googleapis.com/token';
  const now = Math.floor(Date.now() / 1000);
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const claim = { iss: key.client_email, scope: SCOPES.join(' '), aud: tokenUri, iat: now };
  const unsigned = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({ ...claim, exp: now + 3600 })}`;
  const signature = createSign('RSA-SHA256').update(unsigned).sign(key.private_key, 'base64url');
  const response = await fetch(tokenUri, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${signature}`,
    }),
  });
  const body = await response.json();
  if (!response.ok) fail(`Google refused the key: ${body.error_description ?? body.error}`);
  return body.access_token;
}

let token;
async function call(method, path, { body, query, file, type } = {}) {
  token ??= await accessToken();
  const resolved = path.replaceAll('{package}', pkg);
  const url = new URL(
    resolved.startsWith('https://') ? resolved : `${file ? UPLOAD : API}${pkg}/${resolved}`,
  );
  for (const [name, value] of Object.entries(query ?? {})) url.searchParams.set(name, value);
  if (file) url.searchParams.set('uploadType', 'media');

  const headers = { authorization: `Bearer ${token}` };
  if (file) headers['content-type'] = type ?? 'application/octet-stream';
  else if (body !== undefined) headers['content-type'] = 'application/json';
  const response = await fetch(url, {
    method,
    headers,
    body: file ?? (body === undefined ? undefined : JSON.stringify(body)),
  });

  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { text };
  }
  if (!response.ok) {
    const message = data.error?.message ?? text.slice(0, 500);
    const hint = HINTS.find(([pattern]) => pattern.test(message))?.[1];
    fail(`Play said ${response.status}: ${message}${hint ? `\n→ ${hint}` : ''}`);
  }
  return data;
}

// Play changes listings and tracks inside an "edit": open one, change things, then commit it to
// make them real, or delete it to throw them away.
async function inEdit(work, { save }) {
  const { id } = await call('POST', 'edits');
  try {
    const result = await work(id);
    if (save) {
      const query = flags['no-review'] ? { changesNotSentForReview: 'true' } : {};
      await call('POST', `edits/${id}:commit`, { query });
      console.log('Saved in Play Console.');
    } else {
      await call('DELETE', `edits/${id}`);
    }
    return result;
  } catch (error) {
    await call('DELETE', `edits/${id}`).catch(() => {});
    throw error;
  }
}

function guardProduction(track) {
  if (track === 'production' && !flags.production) {
    fail('This reaches everyone on the Play Store. Run it again with --production to confirm.');
  }
}

function parseFraction(value) {
  const fraction = Number(value);
  if (!(fraction > 0 && fraction < 1)) fail('A rollout is a share of users between 0 and 1: 0.2.');
  return fraction;
}

async function language(edit) {
  return flags.lang ?? (await call('GET', `edits/${edit}/details`)).defaultLanguage;
}

function release(versionCodes, { name, notes, lang }) {
  const fraction = flags.fraction === undefined ? undefined : parseFraction(flags.fraction);
  const status = flags.status ?? (fraction ? 'inProgress' : 'completed');
  if (!STATUSES.includes(status)) fail(`--status is one of ${STATUSES.join(', ')}.`);
  if (status === 'inProgress' && !fraction) fail('A staged rollout needs --fraction, such as 0.2.');
  const releaseNotes = typeof notes === 'string' ? [{ language: lang, text: notes }] : notes;
  return {
    ...(name ? { name } : {}),
    versionCodes: versionCodes.map(String),
    status,
    ...(fraction ? { userFraction: fraction } : {}),
    ...(releaseNotes?.length ? { releaseNotes } : {}),
  };
}

function describe(r) {
  const share = r.userFraction ? ` to ${Math.round(r.userFraction * 100)}% of users` : '';
  return `${r.name ?? '(no name)'} · ${r.status}${share} · version code ${r.versionCodes?.join(', ') ?? 'none'}`;
}

async function setTrack(edit, track, newRelease) {
  const { releases = [] } = await call('GET', `edits/${edit}/tracks/${track}`);
  // A staged rollout serves the new release to some users and the completed one to the rest.
  const staged = newRelease.status === 'inProgress' || newRelease.status === 'halted';
  const keep = staged ? releases.filter((r) => r.status === 'completed') : [];
  await call('PUT', `edits/${edit}/tracks/${track}`, {
    body: { track, releases: [...keep, newRelease] },
  });
  console.log(`${track}: ${describe(newRelease)}`);
}

const highestCode = (r) => Math.max(...(r.versionCodes ?? ['0']).map(Number));

const commands = {
  async check() {
    const key = readKey();
    console.log(`Service account: ${key.client_email}\nApp: ${pkg}`);
    await inEdit(
      async (edit) => {
        const details = await call('GET', `edits/${edit}/details`);
        const { tracks = [] } = await call('GET', `edits/${edit}/tracks`);
        console.log(`Default language: ${details.defaultLanguage}`);
        console.log(`Tracks: ${tracks.map((t) => t.track).join(', ') || 'none yet'}`);
      },
      { save: false },
    );
    console.log('Play Console lets this account in.');
  },

  async status() {
    await inEdit(
      async (edit) => {
        const { tracks = [] } = await call('GET', `edits/${edit}/tracks`);
        for (const t of tracks) {
          console.log(t.track);
          for (const r of t.releases ?? []) console.log(`  ${describe(r)}`);
          if (!t.releases?.length) console.log('  no releases');
        }
      },
      { save: false },
    );
  },

  async upload(file) {
    if (!file?.endsWith('.aab')) fail('Give the app bundle: pnpm play upload <app.aab>');
    guardProduction(flags.track);
    const bytes = readFileSync(file);
    await inEdit(
      async (edit) => {
        console.log(`Uploading ${basename(file)} (${(bytes.length / 1e6).toFixed(1)} MB)…`);
        const bundle = await call('POST', `edits/${edit}/bundles`, { file: bytes });
        console.log(`Play accepted version code ${bundle.versionCode}.`);
        const lang = await language(edit);
        await setTrack(edit, flags.track, release([bundle.versionCode], { ...flags, lang }));
      },
      { save: true },
    );
  },

  async promote(from, to) {
    if (!from || !to) fail('pnpm play promote <from-track> <to-track>');
    guardProduction(to);
    await inEdit(
      async (edit) => {
        const { releases = [] } = await call('GET', `edits/${edit}/tracks/${from}`);
        const [latest] = releases
          .filter((r) => r.status !== 'draft')
          .sort((a, b) => highestCode(b) - highestCode(a));
        if (!latest) fail(`${from} has no rolled-out release to promote.`);
        console.log(`Promoting from ${from}: ${describe(latest)}`);
        const lang = await language(edit);
        const notes = flags.notes ?? latest.releaseNotes;
        await setTrack(edit, to, release(latest.versionCodes, { name: latest.name, notes, lang }));
      },
      { save: true },
    );
  },

  async rollout(track, value) {
    if (!track || !value) fail('pnpm play rollout <track> <0.5|complete|halt>');
    guardProduction(track);
    await inEdit(
      async (edit) => {
        const { releases = [] } = await call('GET', `edits/${edit}/tracks/${track}`);
        const staged = releases.find((r) => r.status === 'inProgress' || r.status === 'halted');
        if (!staged) fail(`${track} has no staged rollout.`);
        if (value === 'complete') {
          staged.status = 'completed';
          delete staged.userFraction;
        } else if (value === 'halt') {
          staged.status = 'halted';
        } else {
          staged.status = 'inProgress';
          staged.userFraction = parseFraction(value);
        }
        // Once the new release is complete, the one it replaces leaves the track.
        const others = releases.filter(
          (r) => r !== staged && !(value === 'complete' && r.status === 'completed'),
        );
        await call('PUT', `edits/${edit}/tracks/${track}`, {
          body: { track, releases: [...others, staged] },
        });
        console.log(`${track}: ${describe(staged)}`);
      },
      { save: true },
    );
  },

  async listing(lang) {
    const path = (edit) => (lang ? `edits/${edit}/listings/${lang}` : `edits/${edit}/listings`);
    await inEdit(async (edit) => print(await call('GET', path(edit))), { save: false });
  },

  async 'listing:set'(lang, file) {
    if (!lang || !file) fail('pnpm play listing:set <lang> <listing.json>');
    const body = JSON.parse(readFileSync(file, 'utf8'));
    await inEdit(
      async (edit) => print(await call('PATCH', `edits/${edit}/listings/${lang}`, { body })),
      { save: true },
    );
  },

  async images(lang, type) {
    if (!lang || !type) fail('pnpm play images <lang> <type>');
    await inEdit(
      async (edit) => print(await call('GET', `edits/${edit}/listings/${lang}/${type}`)),
      {
        save: false,
      },
    );
  },

  async 'images:set'(lang, type, ...files) {
    if (!lang || !type || files.length === 0) fail('pnpm play images:set <lang> <type> <file>...');
    const pictures = files.map((file) => {
      const mime = IMAGE_TYPES[extname(file).toLowerCase()];
      if (!mime) fail(`${file}: Play takes PNG or JPEG pictures.`);
      return { name: basename(file), bytes: readFileSync(file), mime };
    });
    await inEdit(
      async (edit) => {
        await call('DELETE', `edits/${edit}/listings/${lang}/${type}`);
        for (const picture of pictures) {
          await call('POST', `edits/${edit}/listings/${lang}/${type}`, {
            file: picture.bytes,
            type: picture.mime,
          });
          console.log(`Uploaded ${picture.name}`);
        }
      },
      { save: true },
    );
  },

  async testers(track) {
    if (!track) fail('pnpm play testers <track>');
    await inEdit(async (edit) => print(await call('GET', `edits/${edit}/testers/${track}`)), {
      save: false,
    });
  },

  async 'testers:set'(track, ...groups) {
    if (!track || groups.length === 0) fail('pnpm play testers:set <track> <group-address>...');
    await inEdit(
      async (edit) => {
        const body = { googleGroups: groups };
        print(await call('PUT', `edits/${edit}/testers/${track}`, { body }));
      },
      { save: true },
    );
  },

  async reviews() {
    const { reviews = [] } = await call('GET', 'reviews', { query: { maxResults: flags.max } });
    if (reviews.length === 0) console.log('No reviews with text in the last week.');
    for (const review of reviews) {
      const said = review.comments?.find((c) => c.userComment)?.userComment;
      const reply = review.comments?.find((c) => c.developerComment)?.developerComment;
      const day = said?.lastModified
        ? new Date(Number(said.lastModified.seconds) * 1000).toISOString().slice(0, 10)
        : '';
      console.log(review.reviewId);
      console.log(`  ${said?.starRating ?? '?'}★ · ${review.authorName ?? 'A user'} · ${day}`);
      console.log(`  ${said?.text?.trim() ?? ''}`);
      if (reply) console.log(`  Replied: ${reply.text}`);
    }
  },

  async reply(id, text) {
    if (!id || !text) fail('pnpm play reply <review-id> "<text>"');
    print(await call('POST', `reviews/${id}:reply`, { body: { replyText: text } }));
  },

  async api(method, path, payload) {
    if (!method || !path) fail('pnpm play api <METHOD> <path> [json|@file.json] [--edit]');
    const verb = method.toUpperCase();
    if (verb !== 'GET' && /tracks\/production/.test(path)) guardProduction('production');
    const body =
      payload === undefined
        ? undefined
        : JSON.parse(payload.startsWith('@') ? readFileSync(payload.slice(1), 'utf8') : payload);
    if (!flags.edit) return print(await call(verb, path, { body }));
    await inEdit(
      async (edit) => print(await call(verb, path.replaceAll('{edit}', edit), { body })),
      {
        save: verb !== 'GET',
      },
    );
  },
};

const [command, ...args] = positionals;
const run = Object.hasOwn(commands, command ?? '') ? commands[command] : undefined;
if (!run || flags.help) {
  const usage = readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n');
  console.log(
    usage
      .slice(
        0,
        usage.findIndex((line) => !line.startsWith('//')),
      )
      .map((line) => line.replace(/^\/\/ ?/, ''))
      .join('\n'),
  );
  process.exitCode = run || !command ? 0 : 1;
} else {
  try {
    await run(...args);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
