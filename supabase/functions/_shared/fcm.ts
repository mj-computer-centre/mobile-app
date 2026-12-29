// Sends phone notifications through Firebase Cloud Messaging (the HTTP v1 API), signed with the
// Firebase project's service account. The key exists only in the functions' secrets
// (FIREBASE_SERVICE_ACCOUNT_JSON): the app never sees it.
// Plain TypeScript using web APIs only, so the unit tests in packages/shared can run it
// (packages/shared/src/messages/fcm.test.ts).

export interface ServiceAccount {
  projectId: string;
  clientEmail: string;
  /** PKCS #8, in PEM, as Firebase writes it in the key file. */
  privateKey: string;
}

/** What a notification says, and what it opens. */
export interface PushContent {
  title: string;
  body: string;
  messageId: string;
}

/** What became of one phone: sent, gone for good (the app was removed: forget the phone), or not reached now. */
export type DeliveryResult = 'sent' | 'gone' | 'failed';

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const REQUEST_TIMEOUT_MS = 10_000;
/** Phones sent to at once: quick for a few thousand students, gentle on the function. */
export const SEND_AT_ONCE = 20;

// Keep in step with PUSH_CHANNEL_ID and PUSH_DATA_KIND in packages/shared (messages.ts).
export const CHANNEL_ID = 'centre-messages';
export const DATA_KIND = 'centre_message';

/**
 * The key file's contents (the JSON Firebase gives under Project settings → Service accounts →
 * Generate new private key), or null when it is missing or is not such a file.
 */
export function parseServiceAccount(raw: string | undefined | null): ServiceAccount | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const { project_id, client_email, private_key } = value as Record<string, unknown>;
    if (
      typeof project_id !== 'string' ||
      typeof client_email !== 'string' ||
      typeof private_key !== 'string' ||
      !private_key.includes('PRIVATE KEY')
    ) {
      return null;
    }
    return { projectId: project_id, clientEmail: client_email, privateKey: private_key };
  } catch {
    return null;
  }
}

function base64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlText(text: string): string {
  return base64Url(new TextEncoder().encode(text));
}

function pemToDer(pem: string): Uint8Array<ArrayBuffer> {
  const base64 = pem
    .replace(/-----BEGIN [A-Z ]+-----/, '')
    .replace(/-----END [A-Z ]+-----/, '')
    .replace(/\s+/g, '');
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

/** The signed assertion Google trades for an access token (RS256, valid for an hour). */
export async function signedAssertion(
  account: ServiceAccount,
  nowSeconds: number,
): Promise<string> {
  const header = base64UrlText(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = base64UrlText(
    JSON.stringify({
      iss: account.clientEmail,
      scope: SCOPE,
      aud: TOKEN_URL,
      iat: nowSeconds,
      exp: nowSeconds + 3600,
    }),
  );
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToDer(account.privateKey),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(`${header}.${claims}`),
  );
  return `${header}.${claims}.${base64Url(new Uint8Array(signature))}`;
}

/** An access token for sending, or null when Google refuses the key. */
export async function accessToken(
  account: ServiceAccount,
  fetchFn: Fetch = fetch,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): Promise<string | null> {
  const assertion = await signedAssertion(account, nowSeconds);
  const response = await fetchFn(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) return null;
  const body = (await response.json().catch(() => null)) as { access_token?: unknown } | null;
  return typeof body?.access_token === 'string' ? body.access_token : null;
}

/** The request for one phone: the words, the channel to show them on, and what to open. */
export function fcmMessageBody(token: string, content: PushContent) {
  return {
    message: {
      token,
      notification: content.body
        ? { title: content.title, body: content.body }
        : { title: content.title },
      data: { kind: DATA_KIND, messageId: content.messageId },
      android: {
        priority: 'HIGH',
        notification: { channel_id: CHANNEL_ID, default_sound: true },
      },
    },
  };
}

/**
 * Whether FCM's answer means the phone will never take a notification again: the app was
 * removed or its data cleared (404, UNREGISTERED), or the token is not one at all.
 */
export function tokenIsGone(status: number, body: unknown): boolean {
  if (status === 404) return true;
  if (status !== 400) return false;
  const error = (body as { error?: { status?: unknown; details?: unknown } } | null)?.error;
  const details = Array.isArray(error?.details) ? error.details : [];
  return details.some(
    (detail) =>
      typeof detail === 'object' &&
      detail !== null &&
      ['UNREGISTERED', 'INVALID_ARGUMENT'].includes(
        String((detail as { errorCode?: unknown }).errorCode),
      ),
  );
}

export async function sendToPhone(
  account: ServiceAccount,
  bearer: string,
  token: string,
  content: PushContent,
  fetchFn: Fetch = fetch,
): Promise<DeliveryResult> {
  try {
    const response = await fetchFn(
      `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(account.projectId)}/messages:send`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${bearer}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(fcmMessageBody(token, content)),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      },
    );
    if (response.ok) return 'sent';
    const body: unknown = await response.json().catch(() => null);
    return tokenIsGone(response.status, body) ? 'gone' : 'failed';
  } catch {
    return 'failed';
  }
}

export interface Delivery {
  sent: number;
  failed: number;
  /** Phones to forget. */
  gone: string[];
}

/** Sends to every phone, SEND_AT_ONCE at a time. One phone failing never stops the rest. */
export async function sendToPhones(
  account: ServiceAccount,
  bearer: string,
  tokens: readonly string[],
  content: PushContent,
  fetchFn: Fetch = fetch,
): Promise<Delivery> {
  const delivery: Delivery = { sent: 0, failed: 0, gone: [] };
  for (let start = 0; start < tokens.length; start += SEND_AT_ONCE) {
    const batch = tokens.slice(start, start + SEND_AT_ONCE);
    const results = await Promise.all(
      batch.map((token) => sendToPhone(account, bearer, token, content, fetchFn)),
    );
    results.forEach((result, index) => {
      if (result === 'sent') delivery.sent += 1;
      else {
        delivery.failed += 1;
        const token = batch[index];
        if (result === 'gone' && token) delivery.gone.push(token);
      }
    });
  }
  return delivery;
}
