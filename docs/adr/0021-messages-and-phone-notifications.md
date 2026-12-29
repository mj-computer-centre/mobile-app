# 0021. Messages to every student: a table read by everyone, and Firebase for the phones

Date: 2026-12-29. Status: accepted.

## Context

The owner asked for a way to write one message and have "a notification of it reach every student who has the app, all at once". The app has a bell ([ADR 0015](0015-comments-and-notifications.md)), but each of its notifications is about a comment, made by a trigger for the people a reply concerns, and it is only seen when the app is open: there was no push to the phone (backlog CMT-08, LTR-01). Home has notices, which stay up until the centre takes them down.

Three choices shaped this: where the message lives, how "unread" is kept for hundreds of students, and what carries it to a phone that is not running the app.

## Decision

1. **A message is a row everyone reads** (`centre_messages`). Staff write it through row-level security (as notices are written); signed-in people read it. It is not copied into `notifications`: one row per student per message would grow with every student, and that table's functions are written around comments, which builds already installed read.
2. **Read is a row per person who opened it** (`centre_message_reads`), behind functions (`my_centre_messages`, `my_unread_centre_message_count`, `mark_centre_message_read`, `mark_all_centre_messages_read`). Unread counts only messages from after the person's account was made, so a new student does not start with a pile. The bell adds this count to its own, and "Mark all as read" reads both.
3. **Firebase Cloud Messaging carries it to the phones, called from an edge function.** The app asks Android for leave to notify and for this phone's FCM token (`expo-notifications`, `getDevicePushTokenAsync`), and gives it to the database (`push_devices`, written only by `register_push_device` and `unregister_push_device`, read only by the function). `push-message` signs in to Google with the Firebase service account (a secret, like the other keys), and sends to each phone with the HTTP v1 API, 20 at a time, forgetting phones Firebase says are gone. Expo's push service was not used: it would put a third company between the centre and the phones and need the same Firebase project anyway. FCM topics were not used: they give no count of phones reached, and a signed-out phone would stay subscribed.
4. **The message and the phones are two steps.** The app writes the message (it is in every bell at once), then asks `push-message` to send it. A failure to reach the phones leaves the message sent and says so; "Send to phones" tries again. A message is sent to phones once (`pushed_at` is claimed before sending).
5. **Without Firebase it still works.** With no `google-services.json` in the build there is no token, and with no service account the function answers `configured: false`. Messages then reach students in the app only, and Admin → Messages says so.

## Consequences

- The privacy policy names the token and Firebase, and says it goes when the student signs out or deletes the account. The Play Console data-safety form gains "Device or other IDs" (for notifications).
- A new Android build is needed (the library is native). The library is loaded only when needed, so development builds made before it still open.
- Signing out takes the phone off first, while the session can still prove whose it is (`lib/push-device.ts`). A shared phone then stops getting the last person's messages.
- Messages go to everyone. Messages to one course's students need enrolments (PAY-01) and a column; the same machinery could ring for a new notice (ADM-22), a live class (ADM-28) or a test that opens (TEST-09).
- `supabase/tests/28_centre_messages.test.sql` holds the access rules; `packages/shared/src/messages/fcm.test.ts` signs with a key made for the test and checks what would be sent, without reaching Google.
