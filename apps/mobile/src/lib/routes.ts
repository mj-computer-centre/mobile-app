import type { Href } from 'expo-router';

/**
 * Every in-app address in one place. Screens navigate with these instead of typing paths, so a
 * renamed route is a one-line change.
 */
export const routes = {
  home: '/' as Href,
  courses: '/courses' as Href,
  tests: '/tests' as Href,
  /** The Tests tab, on its Series tab. */
  testSeriesTab: { pathname: '/tests', params: { tab: 'series' } } as Href,
  contact: '/contact' as Href,
  profile: '/profile' as Href,
  signIn: '/sign-in' as Href,
  completeProfile: '/complete-profile' as Href,
  notifications: '/notifications' as Href,
  /** One message from the centre, by itself: what its notification opens. */
  message: (messageId: string) =>
    ({ pathname: '/message/[messageId]', params: { messageId } }) as Href,
  /** The centre's documents for the student's branch. */
  documents: '/documents' as Href,
  /** One document, in the reader. */
  document: (documentId: string) =>
    ({ pathname: '/document/[documentId]', params: { documentId } }) as Href,
  privacy: '/privacy' as Href,
  deleteAccountInfo: '/delete-account' as Href,
  course: (courseId: string) => ({ pathname: '/course/[courseId]', params: { courseId } }) as Href,
  /** A unit, lesson or chapter (or a course inside the course), by its key in the course's tree. */
  coursePart: (courseId: string, key: string) =>
    ({ pathname: '/part/[courseId]', params: { courseId, key } }) as Href,
  /** `from` is the key of the place the lesson was opened from, when it sits in several. */
  lesson: (courseId: string, lessonId: string, from?: string) =>
    ({
      pathname: '/lesson/[lessonId]',
      params: { lessonId, courseId, ...(from ? { from } : {}) },
    }) as Href,
  notes: (courseId: string, lessonId: string) =>
    ({ pathname: '/notes/[lessonId]', params: { lessonId, courseId } }) as Href,
  /** A test's page: what it is before it is taken, the result afterwards. */
  test: (testId: string) => ({ pathname: '/test/[testId]', params: { testId } }) as Href,
  /** Answering the questions. */
  takeTest: (testId: string) => ({ pathname: '/test/[testId]/take', params: { testId } }) as Href,
  /** Each question with the correct answer, once the test is over. */
  reviewTest: (testId: string) =>
    ({ pathname: '/test/[testId]/review', params: { testId } }) as Href,
  /** A test series: its tests in order, and how far the student has got. */
  testSeries: (seriesId: string) =>
    ({ pathname: '/test-series/[seriesId]', params: { seriesId } }) as Href,
  /**
   * One comment thread by itself: what a notification opens. `commentId` is any comment of the
   * thread; `focus` is the one to pick out (the reply the notification was about).
   */
  commentThread: (commentId: string, focus?: string) =>
    ({
      pathname: '/comment/[commentId]',
      params: { commentId, ...(focus && focus !== commentId ? { focus } : {}) },
    }) as Href,
  admin: {
    home: '/admin' as Href,
    newCourse: '/manage/course/new' as Href,
    course: (courseId: string) =>
      ({ pathname: '/manage/course/[courseId]', params: { courseId } }) as Href,
    section: (sectionId: string, courseId?: string) =>
      ({
        pathname: '/manage/section/[sectionId]',
        params: { sectionId, ...(courseId ? { courseId } : {}) },
      }) as Href,
    library: '/manage/library' as Href,
    /** The Tests page, on its Tests tab. */
    tests: '/manage/tests' as Href,
    newTest: '/manage/test/new' as Href,
    /** New test with the series chosen already: it goes into that series when saved. */
    newTestIn: (seriesId: string) =>
      ({ pathname: '/manage/test/new', params: { seriesId } }) as Href,
    test: (testId: string) => ({ pathname: '/manage/test/[testId]', params: { testId } }) as Href,
    testResults: (testId: string) =>
      ({ pathname: '/manage/test/[testId]/results', params: { testId } }) as Href,
    /** One student's answers, as staff see them. */
    testAttempt: (testId: string, attemptId: string) =>
      ({
        pathname: '/manage/test/[testId]/attempt/[attemptId]',
        params: { testId, attemptId },
      }) as Href,
    /** The Tests page, on its Series tab. */
    testSeriesList: { pathname: '/manage/tests', params: { tab: 'series' } } as Href,
    newTestSeries: '/manage/test-series/new' as Href,
    testSeries: (seriesId: string) =>
      ({ pathname: '/manage/test-series/[seriesId]', params: { seriesId } }) as Href,
    comments: '/manage/comments' as Href,
    students: '/manage/students' as Href,
    /** One student's progress: courses, recent lessons and tests. */
    student: (userId: string) =>
      ({ pathname: '/manage/student/[userId]', params: { userId } }) as Href,
    /** The notices on Home: what the centre wants every student to read first. */
    notices: '/manage/notices' as Href,
    /** A new notice; `start` opens the form ready for a kind the centre writes often. */
    newNotice: (start?: string) =>
      ({ pathname: '/manage/notice/new', params: start ? { start } : {} }) as Href,
    notice: (noticeId: string) =>
      ({ pathname: '/manage/notice/[noticeId]', params: { noticeId } }) as Href,
    /** Messages to every student: written here, in their bell and on their phone. */
    messages: '/manage/messages' as Href,
    /** The centre's documents: Google Drive links, branch by branch. */
    documents: '/manage/documents' as Href,
    newDocument: '/manage/document/new' as Href,
    document: (documentId: string) =>
      ({ pathname: '/manage/document/[documentId]', params: { documentId } }) as Href,
    settings: '/manage/settings' as Href,
    staff: '/manage/staff' as Href,
  },
} as const;
