// POST { messageId } → { configured, sent, failed } : sends a message from the centre to every
// phone that can take a notification. Staff only. The message itself is already in everyone's
// bell (staff wrote it to centre_messages); this tells the phones.
//
// A message is sent to the phones once: a second request for it answers what the first did.
// Without a Firebase key (FIREBASE_SERVICE_ACCOUNT_JSON) nothing is sent and the answer says
// so: the message stays in the bell, which is not an error. A phone whose app was removed is
// forgotten. Shapes: pushMessageRequestSchema and pushMessageResponseSchema in packages/shared.
import { requireStaff, serviceClient } from '../_shared/auth.ts';
import { accessToken, parseServiceAccount, sendToPhones } from '../_shared/fcm.ts';
import { errorResponse, json, preflight } from '../_shared/http.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Rows read at a time: the API answers 1,000 at most.
const PAGE = 1000;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return errorResponse('unknown', 405);

  const caller = await requireStaff(req);
  if (caller instanceof Response) return caller;

  const body = await req.json().catch(() => null);
  const messageId: unknown = body?.messageId;
  if (typeof messageId !== 'string' || !UUID.test(messageId)) return errorResponse('unknown', 400);

  const admin = serviceClient();
  const found = await admin
    .from('centre_messages')
    .select('id, title, body, pushed_at, push_sent, push_failed')
    .eq('id', messageId)
    .maybeSingle();
  if (found.error) {
    console.error('push-message: reading the message failed', found.error.message);
    return errorResponse('unknown', 500);
  }
  if (!found.data) return errorResponse('message_not_found', 404);
  const message = found.data;
  if (message.pushed_at) {
    return json({ configured: true, sent: message.push_sent, failed: message.push_failed });
  }

  const account = parseServiceAccount(Deno.env.get('FIREBASE_SERVICE_ACCOUNT_JSON'));
  if (!account) return json({ configured: false, sent: 0, failed: 0 });

  // Claim the message first, so two presses at once send it once.
  const claimed = await admin
    .from('centre_messages')
    .update({ pushed_at: new Date().toISOString() })
    .eq('id', messageId)
    .is('pushed_at', null)
    .select('id');
  if (claimed.error) {
    console.error('push-message: claiming the message failed', claimed.error.message);
    return errorResponse('unknown', 500);
  }
  if (claimed.data.length === 0) return json({ configured: true, sent: 0, failed: 0 });

  const bearer = await accessToken(account);
  if (!bearer) {
    console.error('push-message: Google refused the Firebase key');
    await admin.from('centre_messages').update({ pushed_at: null }).eq('id', messageId);
    return errorResponse('push_not_accepted', 502);
  }

  const tokens: string[] = [];
  for (let from = 0; ; from += PAGE) {
    const page = await admin
      .from('push_devices')
      .select('token')
      .order('token')
      .range(from, from + PAGE - 1);
    if (page.error) {
      console.error('push-message: reading the phones failed', page.error.message);
      await admin.from('centre_messages').update({ pushed_at: null }).eq('id', messageId);
      return errorResponse('unknown', 500);
    }
    tokens.push(...page.data.map((row) => row.token));
    if (page.data.length < PAGE) break;
  }

  const delivery = await sendToPhones(account, bearer, tokens, {
    title: message.title,
    body: message.body,
    messageId: message.id,
  });

  for (let from = 0; from < delivery.gone.length; from += 100) {
    const gone = delivery.gone.slice(from, from + 100);
    const removed = await admin.from('push_devices').delete().in('token', gone);
    if (removed.error)
      console.error('push-message: forgetting phones failed', removed.error.message);
  }
  const saved = await admin
    .from('centre_messages')
    .update({ push_sent: delivery.sent, push_failed: delivery.failed })
    .eq('id', messageId);
  if (saved.error) console.error('push-message: saving the counts failed', saved.error.message);

  return json({ configured: true, sent: delivery.sent, failed: delivery.failed });
});
