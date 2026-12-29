// Proves the Firebase key in supabase/functions/.env (FIREBASE_SERVICE_ACCOUNT_JSON) can send
// phone notifications, with the same code the push-message function runs
// (supabase/functions/_shared/fcm.ts). It never prints the key or the token Google gives back.
//
//   pnpm push:verify
//
// It trades the key for an access token, then asks Firebase to check a message to a made-up
// phone without sending it (`validate_only`). Firebase answering "that is not a phone" means the
// key may send and Cloud Messaging is switched on in the project. Nothing reaches any phone.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { accessToken, parseServiceAccount } from '../supabase/functions/_shared/fcm.ts';

const envFile = join(dirname(fileURLToPath(import.meta.url)), '../supabase/functions/.env');
let raw;
try {
  const line = readFileSync(envFile, 'utf8')
    .split('\n')
    .find((text) => text.startsWith('FIREBASE_SERVICE_ACCOUNT_JSON='));
  raw = line
    ?.slice(line.indexOf('=') + 1)
    .trim()
    .replace(/^(["'])(.*)\1$/, '$2');
} catch {
  console.error('supabase/functions/.env is missing. See docs/operations/supabase.md, section 8.');
  process.exit(1);
}

const account = parseServiceAccount(raw);
if (!account) {
  console.error(
    'FAIL FIREBASE_SERVICE_ACCOUNT_JSON is missing, or is not a service account key file.',
  );
  process.exit(1);
}
console.log(`ok   key for the Firebase project ${account.projectId}`);

const bearer = await accessToken(account);
if (!bearer) {
  console.error('FAIL Google refused the key (deleted, or from another project?)');
  process.exit(1);
}
console.log('ok   Google gave an access token for Cloud Messaging');

const response = await fetch(
  `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(account.projectId)}/messages:send`,
  {
    method: 'POST',
    headers: { Authorization: `Bearer ${bearer}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      validate_only: true,
      message: { token: 'not-a-real-phone', notification: { title: 'Key check' } },
    }),
  },
);
const body = await response.json().catch(() => null);
const status = body?.error?.status ?? '';
if (response.status === 400 && status === 'INVALID_ARGUMENT') {
  console.log('ok   Cloud Messaging is on and the key may send (the made-up phone was refused)');
} else if (response.ok) {
  console.log('ok   Cloud Messaging accepted the check');
} else {
  const reason = body?.error?.details?.find((detail) => detail.reason)?.reason ?? status;
  console.error(`FAIL Cloud Messaging answered ${response.status} ${reason}`);
  if (reason === 'SERVICE_DISABLED') {
    console.error(
      '     Switch on "Firebase Cloud Messaging API" for the project in Google Cloud Console → APIs.',
    );
  }
  process.exit(1);
}
