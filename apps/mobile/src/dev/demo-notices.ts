// Demo notices for the dev bypass: what the greeting on Home shows, and the admin's list.
// Students are given only what is showing, as row-level security does; staff every one.
import { endOfIndiaDay, toHomeNotice, type HomeNotice, type HomeNoticeRow } from '@mcc/shared';

import { demoId } from './demo-content';

const PLAIN = {
  body: '',
  kind: 'info',
  link_kind: 'none',
  course_id: null,
  link_url: null,
  link_label: null,
  audience: 'all',
  ends_at: null,
  is_active: true,
} satisfies Omit<HomeNoticeRow, 'id' | 'title'>;

export function demoNotices(now: number, staff: boolean): HomeNotice[] {
  const rows: HomeNoticeRow[] = [
    {
      ...PLAIN,
      id: demoId(901),
      title: 'Today’s class',
      body: 'MS Excel: formulas, at 4 pm in the Makhdumpur centre. Bring your notebook.',
      kind: 'class',
      ends_at: endOfIndiaDay(now),
    },
    {
      ...PLAIN,
      id: demoId(902),
      title: 'Update the app',
      body: 'A new version is on the Play Store. Update it to get what is new.',
      kind: 'update',
      link_kind: 'store',
      audience: 'app',
    },
    {
      ...PLAIN,
      id: demoId(903),
      title: 'DCA batch starts on Monday',
      body: 'Seats are few. Give your name at the counter before Saturday.',
      kind: 'important',
      link_kind: 'course',
      course_id: demoId(2),
      link_label: 'See the course',
    },
    // The fourth that is on: the app's three are full (one of them is for the app only), the
    // website's are not, so staff see it marked "Not everywhere".
    {
      ...PLAIN,
      id: demoId(906),
      title: 'Fees for December',
      body: 'Please pay at the counter by the 10th.',
    },
    {
      ...PLAIN,
      id: demoId(904),
      title: 'Holiday on Friday',
      body: 'The centre is closed for Chhath Puja.',
      is_active: false,
    },
    {
      ...PLAIN,
      id: demoId(905),
      title: 'Yesterday’s class',
      body: 'MS Word: mail merge.',
      kind: 'class',
      ends_at: new Date(now - 14 * 60 * 60 * 1000).toISOString(),
    },
  ];
  const all = rows.map(toHomeNotice);
  return staff
    ? all
    : all.filter(
        (notice) => notice.isActive && (notice.endsAt === null || Date.parse(notice.endsAt) > now),
      );
}
