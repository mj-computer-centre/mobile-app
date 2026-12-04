// Demo comments and notifications for the dev-bypass mode: a video with a pinned comment from
// the centre, an answered doubt, an unanswered one, a private doubt and a reported comment; a
// closed test with a thread; and the bell with read and unread notifications. The same threads
// fill the page under the video, the thread screen and the staff list, so they agree.
// Development only; never used in a release bundle.
import {
  COMMENTS_PAGE_SIZE,
  type AdminCommentFilter,
  type AdminCommentThread,
  type AppNotification,
  type Comment,
  type CommentFeed,
  type CommentTarget,
  type CommentThread,
  type ThreadView,
} from '@mcc/shared';
import type { QueryKey } from '@tanstack/react-query';

import { adminCommentKeys } from '@/features/admin';
import { commentsKeys } from '@/features/comments';
import { notificationsKeys } from '@/features/notifications';
import type { DevBypassRole } from '@/lib/dev-bypass';

import { demoId } from './demo-content';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The demo student, and the teacher a student sees replying. */
const ME = 'Priya Kumari';
const TEACHER = 'Sumeru Mishra';

interface Spec {
  n: number;
  /** 'me' is the demo student; 'centre' is staff; anything else is another student's name. */
  by: string;
  body: string;
  ago: number;
  isPrivate?: boolean;
  isPinned?: boolean;
  /** Reports staff have not looked at. */
  reports?: number;
  replies?: Omit<Spec, 'replies' | 'isPrivate' | 'isPinned'>[];
}

interface Place {
  target: CommentTarget;
  title: string;
  courseId: string | null;
  threads: Spec[];
}

const PLACES: Place[] = [
  {
    target: { type: 'lesson', id: demoId(201) },
    title: 'What is a computer?',
    courseId: demoId(1),
    threads: [
      {
        n: 701,
        by: 'centre',
        body: 'Watch this before Sunday’s class. The notes PDF is under the video.',
        ago: 3 * DAY,
        isPinned: true,
      },
      {
        n: 702,
        by: 'me',
        body: 'Is the CPU the same as the cabinet? My friend says the whole box is the CPU.',
        ago: 5 * HOUR,
        replies: [
          {
            n: 703,
            by: 'Rahul Raj',
            body: 'No, the CPU is the chip inside. The box is called the cabinet.',
            ago: 4 * HOUR,
          },
          {
            n: 704,
            by: 'centre',
            body: 'Rahul is right. The CPU is the processor chip on the motherboard; the box that holds everything is the cabinet, or tower.',
            ago: 2 * HOUR,
          },
        ],
      },
      { n: 705, by: 'Ankit Kumar', body: 'Will this come in the monthly test?', ago: 40 * MINUTE },
      {
        n: 706,
        by: 'me',
        body: 'I missed last Sunday’s class. Can I get the notes from that day?',
        ago: DAY,
        isPrivate: true,
        replies: [
          {
            n: 707,
            by: 'centre',
            body: 'Yes. Collect them from the office, or open the PDF under this video.',
            ago: 20 * HOUR,
          },
        ],
      },
      {
        n: 708,
        by: 'Sonu Paswan',
        body: 'Message me for cheap typing notes, I will send my number.',
        ago: 2 * DAY,
        reports: 2,
      },
    ],
  },
  {
    target: { type: 'lesson', id: demoId(204) },
    title: 'Mail merge step by step',
    courseId: demoId(2),
    threads: [
      {
        n: 711,
        by: 'Sneha Kumari',
        body: 'Mail merge is not picking up my Excel sheet. What should I check?',
        ago: 3 * HOUR,
      },
    ],
  },
  {
    target: { type: 'test', id: demoId(405) },
    title: 'Excel basics test',
    courseId: null,
    threads: [
      {
        n: 715,
        by: 'Khushi Sinha',
        body: 'Question 4 confused me. Is a workbook the whole file?',
        ago: 2 * DAY,
        replies: [
          {
            n: 716,
            by: 'centre',
            body: 'Yes: the workbook is the file, and it holds the worksheets.',
            ago: 2 * DAY - 3 * HOUR,
          },
        ],
      },
    ],
  },
];

/** Videos and tests with no comments yet, so their pages show the empty state, not an error. */
const EMPTY_LESSONS = [202, 203, 205, 206, 207, 208, 209, 210];
const EMPTY_TESTS = [401, 402, 403, 404, 406, 407];

export function seedDemoComments(
  set: (key: QueryKey, data: unknown) => void,
  role: DevBypassRole,
  now: number,
): void {
  const staff = role === 'owner' || role === 'admin';
  const myName = role === 'owner' ? 'Dev Owner' : role === 'admin' ? 'Dev Admin' : ME;

  const comment = (
    spec: Omit<Spec, 'replies'>,
    parent: Spec | null,
    isPrivate: boolean,
  ): Comment => {
    const byCentre = spec.by === 'centre';
    const byMe = spec.by === 'me';
    return {
      id: demoId(spec.n),
      parentId: parent ? demoId(parent.n) : null,
      body: spec.body,
      createdAt: new Date(now - spec.ago).toISOString(),
      editedAt: null,
      authorName: byCentre ? (staff ? myName : TEACHER) : byMe ? ME : spec.by,
      authorIsStaff: byCentre,
      // Staff are the centre; the student is "me".
      isMine: staff ? byCentre : byMe,
      isPrivate,
      isHidden: false,
      isPinned: Boolean(spec.isPinned),
      reportedByMe: false,
      openReports: staff ? (spec.reports ?? 0) : 0,
      userId: staff && !byCentre ? demoId(900 + (spec.n % 10)) : null,
    };
  };
  const thread = (spec: Spec): CommentThread => ({
    comment: comment(spec, null, Boolean(spec.isPrivate)),
    replies: (spec.replies ?? []).map((reply) => comment(reply, spec, Boolean(spec.isPrivate))),
    staffReplied: (spec.replies ?? []).some((reply) => reply.by === 'centre'),
  });
  // A private doubt is seen by its author and staff only; the demo student wrote the only one.
  const visible = (spec: Spec) => staff || !spec.isPrivate || spec.by === 'me';

  const adminThreads: AdminCommentThread[] = [];
  for (const place of PLACES) {
    const threads = place.threads
      .filter(visible)
      .map(thread)
      .sort(
        (a, b) =>
          Number(b.comment.isPinned) - Number(a.comment.isPinned) ||
          Date.parse(b.comment.createdAt) - Date.parse(a.comment.createdAt),
      );
    const feed: CommentFeed = {
      threads,
      threadTotal: threads.length,
      commentTotal: threads.reduce((sum, item) => sum + 1 + item.replies.length, 0),
    };
    set(commentsKeys.feed(place.target, COMMENTS_PAGE_SIZE), feed);
    for (const item of threads) {
      const view: ThreadView = {
        thread: item,
        target: place.target,
        targetTitle: place.title,
        courseId: place.courseId,
      };
      set(commentsKeys.thread(item.comment.id), view);
      const last = item.replies.at(-1) ?? item.comment;
      adminThreads.push({
        id: item.comment.id,
        body: item.comment.body,
        createdAt: item.comment.createdAt,
        lastActivityAt: last.createdAt,
        authorName: item.comment.authorName,
        authorIsStaff: item.comment.authorIsStaff,
        userId: item.comment.userId ?? demoId(900),
        target: place.target,
        targetTitle: place.title,
        isPrivate: item.comment.isPrivate,
        isHidden: false,
        isPinned: item.comment.isPinned,
        replyCount: item.replies.length,
        staffReplied: item.staffReplied,
        openReports: item.comment.openReports,
      });
    }
  }
  const empty: CommentFeed = { threads: [], threadTotal: 0, commentTotal: 0 };
  for (const n of EMPTY_LESSONS) {
    set(commentsKeys.feed({ type: 'lesson', id: demoId(n) }, COMMENTS_PAGE_SIZE), empty);
  }
  for (const n of EMPTY_TESTS) {
    set(commentsKeys.feed({ type: 'test', id: demoId(n) }, COMMENTS_PAGE_SIZE), empty);
  }
  set(commentsKeys.hiddenAuthors, []);

  const at = (ago: number) => new Date(now - ago).toISOString();
  const notification = (
    n: number,
    fields: Pick<AppNotification, 'kind' | 'actorName' | 'snippet'> &
      Partial<AppNotification> & { comment: number; thread: number; ago: number; readAgo?: number },
  ): AppNotification => ({
    id: demoId(n),
    kind: fields.kind,
    createdAt: at(fields.ago),
    readAt: fields.readAgo === undefined ? null : at(fields.readAgo),
    commentId: demoId(fields.comment),
    threadId: demoId(fields.thread),
    actorName: fields.actorName,
    actorIsStaff: fields.actorIsStaff ?? false,
    targetType: fields.targetType ?? 'lesson',
    targetTitle: fields.targetTitle ?? 'What is a computer?',
    snippet: fields.snippet,
    isPrivate: fields.isPrivate ?? false,
    isReplyToMe: fields.isReplyToMe ?? false,
  });

  const notifications: AppNotification[] = staff
    ? [
        notification(811, {
          kind: 'comment_new',
          actorName: 'Ankit Kumar',
          snippet: 'Will this come in the monthly test?',
          comment: 705,
          thread: 705,
          ago: 40 * MINUTE,
        }),
        notification(812, {
          kind: 'comment_new',
          actorName: 'Sneha Kumari',
          snippet: 'Mail merge is not picking up my Excel sheet. What should I check?',
          targetTitle: 'Mail merge step by step',
          comment: 711,
          thread: 711,
          ago: 3 * HOUR,
        }),
        notification(813, {
          kind: 'comment_reply',
          actorName: 'Rahul Raj',
          snippet: 'No, the CPU is the chip inside. The box is called the cabinet.',
          comment: 703,
          thread: 702,
          ago: 4 * HOUR,
          readAgo: 3 * HOUR,
        }),
        notification(814, {
          kind: 'comment_reported',
          actorName: 'Sonu Paswan',
          snippet: 'Message me for cheap typing notes, I will send my number.',
          comment: 708,
          thread: 708,
          ago: DAY,
        }),
        notification(815, {
          kind: 'comment_new',
          actorName: ME,
          snippet: 'I missed last Sunday’s class. Can I get the notes from that day?',
          isPrivate: true,
          comment: 706,
          thread: 706,
          ago: DAY,
          readAgo: 21 * HOUR,
        }),
      ]
    : [
        notification(801, {
          kind: 'comment_reply',
          actorName: TEACHER,
          actorIsStaff: true,
          isReplyToMe: true,
          snippet:
            'Rahul is right. The CPU is the processor chip on the motherboard; the box that holds everything is the cabinet, or tower.',
          comment: 704,
          thread: 702,
          ago: 2 * HOUR,
        }),
        notification(802, {
          kind: 'comment_reply',
          actorName: 'Rahul Raj',
          isReplyToMe: true,
          snippet: 'No, the CPU is the chip inside. The box is called the cabinet.',
          comment: 703,
          thread: 702,
          ago: 4 * HOUR,
          readAgo: 3 * HOUR,
        }),
        notification(803, {
          kind: 'comment_reply',
          actorName: TEACHER,
          actorIsStaff: true,
          isReplyToMe: true,
          isPrivate: true,
          snippet: 'Yes. Collect them from the office, or open the PDF under this video.',
          comment: 707,
          thread: 706,
          ago: 20 * HOUR,
        }),
      ];
  set(notificationsKeys.list, notifications);
  set(notificationsKeys.unread, notifications.filter((item) => item.readAt === null).length);

  if (!staff) return;
  const newestFirst = [...adminThreads].sort(
    (a, b) => Date.parse(b.lastActivityAt) - Date.parse(a.lastActivityAt),
  );
  const lists: Record<AdminCommentFilter, AdminCommentThread[]> = {
    unanswered: newestFirst.filter((item) => !item.authorIsStaff && !item.staffReplied),
    reported: newestFirst.filter((item) => item.openReports > 0),
    private: newestFirst.filter((item) => item.isPrivate),
    all: newestFirst,
  };
  for (const filter of Object.keys(lists) as AdminCommentFilter[]) {
    set(adminCommentKeys.threads(filter), lists[filter]);
  }
  set(adminCommentKeys.counts, {
    unanswered: lists.unanswered.length,
    reported: lists.reported.length,
  });
}
