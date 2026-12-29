import { describe, expect, it } from 'vitest';

import {
  accessToken,
  CHANNEL_ID,
  DATA_KIND,
  fcmMessageBody,
  parseServiceAccount,
  SEND_AT_ONCE,
  sendToPhones,
  signedAssertion,
  tokenIsGone,
  type ServiceAccount,
} from '../../../../supabase/functions/_shared/fcm';
import { PUSH_CHANNEL_ID, PUSH_DATA_KIND } from './messages';

// The code that talks to Firebase lives with the edge functions; it is plain TypeScript, so it
// is tested here. A key is made for the test and requests are caught before they leave:
// nothing below reaches Google.

function toBase64(bytes: ArrayBuffer): string {
  let binary = '';
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function testAccount(): Promise<{ account: ServiceAccount; publicKey: CryptoKey }> {
  const pair = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  );
  const pkcs8 = toBase64(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  const pem = `-----BEGIN PRIVATE KEY-----\n${pkcs8.match(/.{1,64}/g)?.join('\n')}\n-----END PRIVATE KEY-----\n`;
  return {
    account: {
      projectId: 'mjcc-test',
      clientEmail: 'push@mjcc-test.iam.gserviceaccount.com',
      privateKey: pem,
    },
    publicKey: pair.publicKey,
  };
}

const content = { title: 'Holiday tomorrow', body: 'Closed on 1 January.', messageId: 'm1' };

describe('Firebase: the key', () => {
  it('reads the key file Firebase gives, and nothing else', () => {
    const file = JSON.stringify({
      type: 'service_account',
      project_id: 'mjcc',
      client_email: 'a@mjcc.iam.gserviceaccount.com',
      private_key: '-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n',
    });
    expect(parseServiceAccount(file)).toEqual({
      projectId: 'mjcc',
      clientEmail: 'a@mjcc.iam.gserviceaccount.com',
      privateKey: '-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n',
    });
    expect(parseServiceAccount(undefined)).toBeNull();
    expect(parseServiceAccount('')).toBeNull();
    expect(parseServiceAccount('not json')).toBeNull();
    expect(parseServiceAccount(JSON.stringify({ project_id: 'mjcc' }))).toBeNull();
  });

  it('signs the assertion with it, for an hour', async () => {
    const { account, publicKey } = await testAccount();
    const jwt = await signedAssertion(account, 1_800_000_000);
    const [header, claims, signature] = jwt.split('.');
    expect(JSON.parse(new TextDecoder().decode(fromBase64Url(header ?? '')))).toEqual({
      alg: 'RS256',
      typ: 'JWT',
    });
    expect(JSON.parse(new TextDecoder().decode(fromBase64Url(claims ?? '')))).toEqual({
      iss: account.clientEmail,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: 1_800_000_000,
      exp: 1_800_003_600,
    });
    const valid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      publicKey,
      fromBase64Url(signature ?? ''),
      new TextEncoder().encode(`${header}.${claims}`),
    );
    expect(valid).toBe(true);
  });

  it('trades it for an access token, and says so when Google refuses', async () => {
    const { account } = await testAccount();
    const asked: { url: string; body: string }[] = [];
    const token = await accessToken(account, async (url, init) => {
      asked.push({ url, body: String(init?.body) });
      return new Response(JSON.stringify({ access_token: 'ya29.test' }), { status: 200 });
    });
    expect(token).toBe('ya29.test');
    expect(asked[0]?.url).toBe('https://oauth2.googleapis.com/token');
    expect(asked[0]?.body).toContain(
      'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer',
    );

    const refused = await accessToken(account, async () => new Response('{}', { status: 400 }));
    expect(refused).toBeNull();
  });
});

describe('Firebase: sending', () => {
  it('puts the words on the app’s channel, and says which message it is', () => {
    expect(fcmMessageBody('tok', content)).toEqual({
      message: {
        token: 'tok',
        notification: { title: 'Holiday tomorrow', body: 'Closed on 1 January.' },
        data: { kind: 'centre_message', messageId: 'm1' },
        android: {
          priority: 'HIGH',
          notification: { channel_id: 'centre-messages', default_sound: true },
        },
      },
    });
    expect(fcmMessageBody('tok', { ...content, body: '' }).message.notification).toEqual({
      title: 'Holiday tomorrow',
    });
  });

  it('uses the channel and the kind the app knows', () => {
    expect(CHANNEL_ID).toBe(PUSH_CHANNEL_ID);
    expect(DATA_KIND).toBe(PUSH_DATA_KIND);
  });

  it('forgets a phone only when Firebase says it is gone for good', () => {
    expect(tokenIsGone(404, null)).toBe(true);
    expect(
      tokenIsGone(400, {
        error: {
          status: 'INVALID_ARGUMENT',
          details: [
            {
              '@type': 'type.googleapis.com/google.firebase.fcm.v1.FcmError',
              errorCode: 'INVALID_ARGUMENT',
            },
          ],
        },
      }),
    ).toBe(true);
    expect(tokenIsGone(400, { error: { status: 'INVALID_ARGUMENT' } })).toBe(false);
    expect(tokenIsGone(429, null)).toBe(false);
    expect(tokenIsGone(503, null)).toBe(false);
  });

  it('sends to every phone, a few at a time, and one failing never stops the rest', async () => {
    const { account } = await testAccount();
    const tokens = Array.from({ length: SEND_AT_ONCE * 2 + 3 }, (_, index) => `token-${index}`);
    let inFlight = 0;
    let most = 0;
    const result = await sendToPhones(account, 'ya29.test', tokens, content, async (url, init) => {
      expect(url).toBe('https://fcm.googleapis.com/v1/projects/mjcc-test/messages:send');
      expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer ya29.test');
      inFlight += 1;
      most = Math.max(most, inFlight);
      await Promise.resolve();
      inFlight -= 1;
      const token = (JSON.parse(String(init?.body)) as { message: { token: string } }).message
        .token;
      if (token === 'token-1') return new Response('{}', { status: 404 });
      if (token === 'token-2') return new Response('{}', { status: 503 });
      if (token === 'token-3') throw new Error('network down');
      return new Response('{}', { status: 200 });
    });
    expect(result).toEqual({ sent: tokens.length - 3, failed: 3, gone: ['token-1'] });
    expect(most).toBeLessThanOrEqual(SEND_AT_ONCE);
  });
});
