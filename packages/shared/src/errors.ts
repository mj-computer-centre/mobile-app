/**
 * Stable error codes. Database functions raise `mcc:<code>` (see private.fail in the foundation
 * migration); edge functions return `{ error: { code } }`. The app shows `errorMessage(code)`.
 */
export const ERROR_CODES = [
  'staff_only',
  'owner_only',
  'last_owner',
  'student_is_staff',
  'user_not_found',
  'course_not_found',
  'section_not_found',
  'lesson_not_found',
  'order_mismatch',
  'level_not_allowed',
  'level_conflict',
  'content_loop',
  'invalid_content',
  'too_many_items',
  'notes_must_be_pdf',
  'duplicate_video',
  'file_too_large',
  'test_not_found',
  'test_not_open',
  'test_closed',
  'test_has_no_questions',
  'test_time_over',
  'test_already_submitted',
  'retake_not_allowed',
  'retake_closed',
  'app_update_required',
  'attempt_not_found',
  'invalid_answer',
  'invalid_question',
  'question_not_found',
  'too_many_questions',
  'word_file_old_format',
  'word_file_unreadable',
  'comment_not_found',
  'comments_closed',
  'comment_rules_required',
  'comment_rate_limited',
  'invalid_comment',
  'comment_action_not_allowed',
  'series_not_found',
  'too_many_tests_in_series',
  'ai_images_not_set_up',
  'ai_images_used_up',
  'ai_images_failed',
  'images_not_set_up',
  'image_not_accepted',
  'image_upload_failed',
  'invalid_rating',
  'message_not_found',
  'push_not_accepted',
  'invalid_youtube_link',
  'youtube_not_found',
  'youtube_unavailable',
  'not_signed_in',
  'mobile_required',
  'network',
  'demo_mode',
  'unknown',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

const MESSAGES: Record<ErrorCode, string> = {
  staff_only: 'Only the centre’s staff can do this.',
  owner_only: 'Only the owner can do this.',
  last_owner: 'The centre needs at least one owner. Add another owner first.',
  student_is_staff: 'This person is on the staff. Remove them from Staff first.',
  user_not_found:
    'No account with this email. Ask them to sign in to the app once, then try again.',
  course_not_found: 'This course no longer exists.',
  section_not_found: 'This unit no longer exists.',
  lesson_not_found: 'This lesson no longer exists.',
  order_mismatch: 'Someone else changed this list. Refresh and try again.',
  level_not_allowed:
    'That can’t go here. A unit holds lessons and chapters, a lesson holds chapters, and a chapter holds videos, notes and tests. Only a course can hold another course.',
  level_conflict:
    'The level can’t change: it would put this group inside a smaller one, or a bigger one inside it. Move it first.',
  content_loop: 'A course can’t hold itself, or a course that already holds it.',
  invalid_content: 'That can’t be added here. Check the name and try again.',
  too_many_items: 'Add at most 500 things at once.',
  notes_must_be_pdf: 'Notes attached to a video must be a PDF.',
  duplicate_video: 'This video is already in the library.',
  file_too_large: 'This file is too big. PDFs can be up to 50 MB and pictures up to 5 MB.',
  test_not_found: 'This test is no longer available.',
  test_not_open: 'This test has not started yet.',
  test_closed: 'This test has ended, and it cannot be taken late.',
  test_has_no_questions: 'This test has no questions yet.',
  test_time_over: 'Time is up for this test.',
  test_already_submitted: 'You have already submitted this test.',
  retake_not_allowed: 'This test can be taken only once.',
  retake_closed: 'This test has closed, so it cannot be taken again. Your best score stands.',
  app_update_required:
    'This test needs the newest version of the app. Update it from the Play Store, then start the test.',
  attempt_not_found: 'We could not find your attempt at this test.',
  invalid_answer: 'That answer could not be saved. Refresh and try again.',
  invalid_question:
    'Check the question: it needs text, two to six options, and one of them marked correct.',
  question_not_found: 'This question no longer exists.',
  too_many_questions: 'A test can have up to 200 questions.',
  word_file_old_format:
    'This is an old Word file (.doc). Open it in Word, choose Save As → Word Document (.docx), and upload that.',
  word_file_unreadable:
    'This file could not be read as a Word document. Choose a .docx file, or copy the questions and paste them instead.',
  comment_not_found: 'This comment is no longer here.',
  comments_closed:
    'Comments are not open here. On a test they open after it closes; a hidden comment takes no replies.',
  comment_rules_required: 'Please read and accept the comment rules first.',
  comment_rate_limited:
    'You have written 10 comments in the last hour. Wait a little, then try again.',
  invalid_comment: 'Write your comment in up to 1,000 characters.',
  comment_action_not_allowed: 'That cannot be done to this comment.',
  series_not_found: 'This test series no longer exists.',
  too_many_tests_in_series: 'A test series can hold up to 200 tests.',
  ai_images_not_set_up:
    'AI pictures are not switched on yet. Upload a picture instead, or ask the developer to add the Cloudflare keys.',
  ai_images_used_up:
    'Today’s free AI pictures are used up. Try again tomorrow, or upload a picture.',
  ai_images_failed: 'Could not make pictures right now. Try again, or upload a picture.',
  images_not_set_up:
    'Pictures cannot be saved yet. Ask the developer to add the Cloudinary keys to the project.',
  image_not_accepted: 'This is not a picture the app can use. Choose a JPG, PNG or WebP picture.',
  image_upload_failed: 'Could not save the picture. Check your connection and try again.',
  invalid_rating: 'Give one to five stars.',
  message_not_found: 'This message is no longer here.',
  push_not_accepted:
    'The message is in everyone’s bell, but phones were not told: Google did not accept the app’s Firebase key. Ask the developer to check it.',
  invalid_youtube_link: 'This is not a YouTube video or playlist link.',
  youtube_not_found:
    'YouTube could not find this video or playlist. Check that it is Public or Unlisted.',
  youtube_unavailable: 'YouTube did not respond. Try again in a minute.',
  not_signed_in: 'Please sign in again.',
  mobile_required: 'Add your mobile number first, then try again.',
  network: 'No internet connection. Check your connection and try again.',
  demo_mode:
    'Dev bypass is on, so nothing is saved. Remove EXPO_PUBLIC_DEV_AUTH_BYPASS and sign in to use a real project.',
  unknown: 'Something went wrong. Please try again.',
};

export class AppError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, options?: { cause?: unknown }) {
    super(MESSAGES[code], options);
    this.name = 'AppError';
    this.code = code;
  }
}

export function errorMessage(code: ErrorCode): string {
  return MESSAGES[code];
}

function isErrorCode(value: string): value is ErrorCode {
  return (ERROR_CODES as readonly string[]).includes(value);
}

/** Turns anything thrown by Supabase, fetch or our own code into an AppError. */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const message =
    typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message: unknown }).message)
      : '';
  const match = /mcc:([a-z_]+)/.exec(message);
  if (match?.[1] && isErrorCode(match[1])) return new AppError(match[1], { cause: error });
  if (/network request failed|failed to fetch|networkerror/i.test(message)) {
    return new AppError('network', { cause: error });
  }
  if (/jwt|not authenticated|auth session missing/i.test(message)) {
    return new AppError('not_signed_in', { cause: error });
  }
  return new AppError('unknown', { cause: error });
}
