import { z } from 'zod';

import { indiaDay } from '../activity/daily';
import type { TableInsert } from '../db';
import {
  NOTICE_AUDIENCES,
  NOTICE_KINDS,
  NOTICE_LINK_KINDS,
  toHomeNotice,
  type HomeNotice,
  type HomeNoticeRow,
} from '../home/notices';

/** The notice form in the admin panel. The database checks the same things again. */
export const noticeFormSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Enter a heading')
      .max(80, 'Keep the heading under 80 characters'),
    body: z.string().trim().max(400, 'Keep the message under 400 characters'),
    kind: z.enum(NOTICE_KINDS),
    linkKind: z.enum(NOTICE_LINK_KINDS),
    courseId: z.string().nullable(),
    // These two belong to a button, and are checked below only for the button that uses them:
    // the form hides them otherwise, and an error on a hidden field is a Save that does nothing.
    linkUrl: z.string(),
    linkLabel: z.string(),
    audience: z.enum(NOTICE_AUDIENCES),
    /** When students stop seeing it (an ISO time); null keeps it until it is switched off. */
    endsAt: z.string().nullable(),
    isActive: z.boolean(),
  })
  .superRefine((values, context) => {
    if (values.linkKind === 'url') {
      const url = values.linkUrl.trim();
      const message = !/^https:\/\/\S+$/.test(url)
        ? 'Paste a full link starting with https://'
        : url.length > 500
          ? 'This link is too long'
          : null;
      if (message) context.addIssue({ code: 'custom', path: ['linkUrl'], message });
    }
    if (values.linkKind !== 'none' && values.linkLabel.trim().length > 30) {
      context.addIssue({
        code: 'custom',
        path: ['linkLabel'],
        message: 'Keep the button’s words under 30 characters',
      });
    }
    if (values.linkKind === 'course' && !values.courseId) {
      context.addIssue({ code: 'custom', path: ['courseId'], message: 'Choose the course' });
    }
    if (values.endsAt !== null && !Number.isFinite(Date.parse(values.endsAt))) {
      context.addIssue({ code: 'custom', path: ['endsAt'], message: 'Choose a date and time' });
    }
  });

export type NoticeFormValues = z.infer<typeof noticeFormSchema>;

export const EMPTY_NOTICE_FORM: NoticeFormValues = {
  title: '',
  body: '',
  kind: 'info',
  linkKind: 'none',
  courseId: null,
  linkUrl: '',
  linkLabel: '',
  audience: 'all',
  endsAt: null,
  isActive: true,
};

/**
 * The end of today in India, where the centre is: when a notice about today's class is over.
 * Five to midnight, not a minute to: the date picker moves in five-minute steps, and would
 * round 11:59 pm up into tomorrow.
 */
export function endOfIndiaDay(now: number): string {
  return new Date(`${indiaDay(now)}T23:55:00+05:30`).toISOString();
}

/** Ready-made starts for the notices the centre writes most. */
export const NOTICE_STARTERS = ['class', 'update', 'blank'] as const;
export type NoticeStarter = (typeof NOTICE_STARTERS)[number];

export const NOTICE_STARTER_NAMES: Record<NoticeStarter, { title: string; hint: string }> = {
  class: { title: 'Today’s class', hint: 'Takes itself down at the end of the day' },
  update: { title: 'Update the app', hint: 'With a button to the Play Store, in the app only' },
  blank: { title: 'Something else', hint: 'A holiday, a result, fees, anything' },
};

/** The form as it opens for a starter. `now` sets the end of today for a class notice. */
export function noticeStarterForm(starter: NoticeStarter, now: number): NoticeFormValues {
  if (starter === 'class') {
    return {
      ...EMPTY_NOTICE_FORM,
      title: 'Today’s class',
      kind: 'class',
      endsAt: endOfIndiaDay(now),
    };
  }
  if (starter === 'update') {
    return {
      ...EMPTY_NOTICE_FORM,
      title: 'Update the app',
      body: 'A new version is on the Play Store. Update it to get what is new.',
      kind: 'update',
      linkKind: 'store',
      audience: 'app',
    };
  }
  return EMPTY_NOTICE_FORM;
}

/** Only what belongs to the chosen button is saved: a web address without a web link is dropped. */
export function noticeFormToRow(
  values: NoticeFormValues,
): Required<
  Pick<
    TableInsert<'home_notices'>,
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
  >
> {
  return {
    title: values.title.trim(),
    body: values.body.trim(),
    kind: values.kind,
    link_kind: values.linkKind,
    course_id: values.linkKind === 'course' ? values.courseId : null,
    link_url: values.linkKind === 'url' ? values.linkUrl.trim() : null,
    link_label: values.linkKind === 'none' ? null : values.linkLabel.trim() || null,
    audience: values.audience,
    ends_at: values.endsAt,
    is_active: values.isActive,
  };
}

/** A saved notice, back in the form. */
export function noticeToForm(notice: HomeNotice): NoticeFormValues {
  return {
    title: notice.title,
    body: notice.body,
    kind: notice.kind,
    linkKind: notice.link.kind,
    courseId: notice.link.kind === 'course' ? notice.link.courseId : null,
    linkUrl: notice.link.kind === 'url' ? notice.link.url : '',
    linkLabel: notice.link.kind === 'none' ? '' : (notice.linkLabel ?? ''),
    audience: notice.audience,
    endsAt: notice.endsAt,
    isActive: notice.isActive,
  };
}

/** A saved row, back in the form. What this build does not know opens as the plainest. */
export function noticeRowToForm(row: HomeNoticeRow): NoticeFormValues {
  return noticeToForm(toHomeNotice(row));
}

/** What the form holds, as the notice students would see: for the preview beside the form. */
export function noticeFormPreview(values: NoticeFormValues): HomeNotice {
  return toHomeNotice({ id: 'preview', ...noticeFormToRow(values) });
}
