// Fills the React Query cache with demo data for the dev-bypass mode, so every screen renders
// without a backend. Reads come from the cache; anything not seeded, and every save, fails with
// the "demo_mode" message because src/lib/supabase.ts refuses to create a client.
import type { Centre, SiteStats } from '@mcc/shared';
import type { QueryClient, QueryKey } from '@tanstack/react-query';

import { adminKeys, type DashboardStats, type StaffMember } from '@/features/admin';
import { catalogKeys } from '@/features/catalog';
import { settingsKeys, type CentreSettings } from '@/features/contact';
import { documentsKeys } from '@/features/documents';
import { homeKeys } from '@/features/home';
import { liveKeys } from '@/features/live';
import { ratingKeys } from '@/features/player';
import { profileKeys, type Profile } from '@/features/profile';
import { siteKeys } from '@/features/site';
import { testsKeys, type MyTestsResult, type TestPaper } from '@/features/tests';
import { DEV_USER_ID, type DevBypassRole } from '@/lib/dev-bypass';

import { seedAdminContentCache } from './demo-admin-content';
import { seedDemoComments } from './demo-comments';
import { demoCourses, demoId, demoLessons, outlineOf, toDetail, toSummary } from './demo-content';
import { demoDocuments, demoLives, demoRating } from './demo-extras';
import {
  demoStudentsWithProgress,
  seedDemoStudentPages,
  seedMyDemoProgress,
} from './demo-progress';
import { demoLeaderboard } from './demo-leaderboards';
import { seedDemoMessages } from './demo-messages';
import { demoNotices } from './demo-notices';
import { demoPublicTestSeries, demoTestSeries } from './demo-test-series';
import { buildDemoTests, demoQuestions } from './demo-tests';

const TEN_YEARS_MS = 10 * 365 * 24 * 60 * 60 * 1000;
const NOW = '2026-10-24T09:00:00.000Z';

function demoProfile(role: DevBypassRole): Profile {
  return {
    id: DEV_USER_ID,
    full_name: role === 'owner' ? 'Dev Owner' : role === 'admin' ? 'Dev Admin' : 'Priya Kumari',
    email: 'dev@example.com',
    phone: null,
    city: 'Makhdumpur',
    interested_course_id: demoId(2),
    profile_completed_at: NOW,
  };
}

// The centre's real number and branches, so the Contact screen and the website show their keys
// and addresses in demo mode with nothing made up. The timings below are still an example.
const demoSettings: CentreSettings = {
  id: 1,
  centre_name: 'Mishra Ji Computer Centre (demo)',
  phone: '7992476501',
  whatsapp: '7992476501',
  email: null,
  address: 'Near Government School, Makhdumpur, Jehanabad, Bihar',
  map_url: 'https://maps.google.com/?q=Makhdumpur',
  timings: 'Demo timings: Mon–Sat, 8 am – 6 pm',
  youtube_url: 'https://www.youtube.com/',
  facebook_url: null,
  instagram_url: null,
  play_store_url: null,
  updated_at: NOW,
};

const demoCentres: Centre[] = [
  {
    id: demoId(951),
    name: 'Makhdumpur Centre',
    address: 'Near Sakari Hospital, opposite road, Station jane ka rasta, Makhdumpur, Jehanabad',
    map_url: null,
    position: 0,
  },
  {
    id: demoId(952),
    name: 'Paibigha Centre',
    address: 'Tinmuhani–Surya Mandir Road, Kanha Kids Play School ke niche, Paibigha (Gaya)',
    map_url: null,
    position: 1,
  },
  {
    id: demoId(953),
    name: 'Kespa (Allipur) Centre',
    address: 'Near Tara Mai Koyripatti More, Kespa, Allipur, Tekari, Gaya',
    map_url: null,
    position: 2,
  },
];

export function seedDemoCache(queryClient: QueryClient, role: DevBypassRole): void {
  // Seeded data never goes stale or gets garbage-collected, so it is never refetched.
  queryClient.setDefaultOptions({
    ...queryClient.getDefaultOptions(),
    queries: { ...queryClient.getDefaultOptions().queries, gcTime: Infinity, retry: false },
  });
  const set = (key: QueryKey, data: unknown) =>
    queryClient.setQueryData(key, data, { updatedAt: Date.now() + TEN_YEARS_MS });

  const published = demoCourses.filter((c) => c.record.is_published);
  const tests = buildDemoTests(Date.now());

  // What anyone may see, signed in or not: the public website runs on these.
  const videos = demoLessons.filter((lesson) => lesson.kind === 'video').length;
  const stats: SiteStats = {
    courses: published.length,
    videos,
    notes: demoLessons.length - videos,
    tests: tests.myTests.length,
  };
  set(settingsKeys.all, demoSettings);
  set(settingsKeys.centres, demoCentres);
  set(catalogKeys.courses(false), published.map(toSummary));
  set(siteKeys.stats, stats);
  set(siteKeys.upcomingTests, tests.publicTests);
  set(siteKeys.testSeries, demoPublicTestSeries);
  for (const demo of published) {
    set(siteKeys.outline(demo.record.id), outlineOf(demo, tests.records));
    set(siteKeys.course(demo.record.id), {
      ...toSummary(demo),
      aboutPoints: demo.record.about_points,
    });
  }

  if (role === 'visitor') return;

  set(profileKeys.mine(DEV_USER_ID), demoProfile(role));
  set(catalogKeys.courses(true), demoCourses.map(toSummary));
  set(
    catalogKeys.courseOptions,
    published.map((c) => ({ id: c.record.id, title: c.record.title })),
  );
  // Staff see draft tests inside a course; students do not (as row-level security decides).
  const staffView = role === 'owner' || role === 'admin';
  set(homeKeys.notices, demoNotices(Date.now(), staffView));
  for (const demo of demoCourses)
    set(catalogKeys.course(demo.record.id), toDetail(demo, tests.records, staffView));
  // Progress in the first course: one video watched, the next half-way (Continue, ticks).
  const firstCourse = published[0] ? toDetail(published[0], tests.records, staffView) : undefined;
  const now = Date.now();
  seedMyDemoProgress(set, firstCourse, now);
  // A class that is on, one about to start, the centre's documents, and stars on the videos.
  set(liveKeys.lessons, demoLives(firstCourse, now));
  set(documentsKeys.list, demoDocuments(demoCentres, staffView));
  demoLessons.forEach((lesson, index) => {
    if (lesson.kind === 'video') set(ratingKeys.video(lesson.id), demoRating(index));
  });

  const myTests: MyTestsResult = { tests: tests.myTests, clockOffsetMs: 0 };
  const paper: TestPaper = {
    questions: demoQuestions.map(({ id, position, prompt, options, marks }) => ({
      id,
      position,
      prompt,
      options,
      marks,
    })),
    answers: tests.running.answers,
  };
  set(testsKeys.mine, myTests);
  set(
    testsKeys.series,
    demoTestSeries.filter((series) => series.isPublished),
  );
  set(testsKeys.paper(tests.running.testId, tests.running.attemptId), paper);
  set(testsKeys.summary(tests.finished.summary.attemptId), tests.finished.summary);
  // Read only once the running test has been submitted for leaving (dev/demo-test-leaving.ts).
  set(testsKeys.summary(tests.runningEnded.attemptId), tests.runningEnded);
  set(testsKeys.summary(tests.retaken.attemptId), tests.retaken);
  // Leaderboards: the demo student is 4th in the tests they took, 12th in the others.
  const nowMs = Date.now();
  for (const test of tests.myTests) {
    if (Date.parse(test.startsAt) > nowMs) continue;
    set(
      testsKeys.testLeaderboard(test.id),
      demoLeaderboard({
        totalMarks: test.totalMarks,
        isFinal: Date.parse(test.endsAt) <= nowMs,
        myPlace: test.attempt ? 4 : 12,
      }),
    );
  }
  for (const series of demoTestSeries) {
    set(
      testsKeys.seriesLeaderboard(series.id),
      demoLeaderboard({ totalMarks: 30, isFinal: false, myPlace: 2, testsDone: 3 }),
    );
  }
  set(testsKeys.review(tests.finished.summary.attemptId), tests.finished.review);
  // Comments under a video and a closed test, and the bell.
  seedDemoComments(set, role, now);
  seedDemoMessages(set, staffView, now);

  if (role === 'student') return;
  const demo = demoStudentsWithProgress(now);
  const demoStudents = demo.students;
  seedDemoStudentPages(set, demo, firstCourse, now);

  const dashboard: DashboardStats = {
    studentsTotal: demoStudents.length,
    studentsLast7Days: 2,
    coursesPublished: published.length,
    coursesTotal: demoCourses.length,
    lessonsTotal: demoLessons.length,
    testsPublished: tests.myTests.length,
    testsTotal: tests.adminTests.length,
    attemptsTotal: tests.adminTests.reduce((sum, test) => sum + test.attemptCount, 0),
  };
  const staff: StaffMember[] = [
    {
      user_id: DEV_USER_ID,
      role,
      created_at: NOW,
      full_name: demoProfile(role).full_name,
      email: 'dev@example.com',
    },
  ];
  set(adminKeys.dashboard, dashboard);
  set(adminKeys.students, demoStudents);
  set(adminKeys.staff, staff);
  for (const demo of demoCourses) set(adminKeys.course(demo.record.id), demo.record);
  // The library and what each course, unit, lesson and chapter holds, from the same demo trees.
  seedAdminContentCache(queryClient);

  set(adminKeys.tests, tests.adminTests);
  set(adminKeys.testSeries, demoTestSeries);
  for (const record of tests.records) {
    set(adminKeys.test(record.id), record);
    set(adminKeys.testQuestions(record.id), demoQuestions);
    set(
      adminKeys.testResults(record.id),
      record.ends_at < new Date().toISOString() ? tests.results : [],
    );
  }
  // Staff open any attempt from the results list; in demo mode they all show the same answers.
  for (const result of tests.results) {
    set(testsKeys.summary(result.attemptId), {
      ...tests.finished.summary,
      attemptId: result.attemptId,
      leaveCount: result.leaveCount,
      awaySeconds: result.awaySeconds,
      endedForLeaving: result.endedForLeaving,
      watched: result.watched,
    });
    set(testsKeys.review(result.attemptId), tests.finished.review);
  }
}
