import { centrePlaces, groupTests, testPhase } from '@mcc/shared';
import { useQueryClient } from '@tanstack/react-query';
import { router, useIsFocused } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { CourseCard, CourseGrid, CourseGridSkeleton, useCourses } from '@/features/catalog';
import { ContactActions, useCentres, useSettings } from '@/features/contact';
import { documentsKeys, HomeDocuments } from '@/features/documents';
import { HomeLive, useLiveLessons, useWatchLive } from '@/features/live';
import { useMyProfile } from '@/features/profile';
import { useMyCourseProgress } from '@/features/progress';
import {
  NextTestCard,
  pickFeaturedTest,
  TestRow,
  useMyTests,
  useServerNow,
} from '@/features/tests';
import { routes } from '@/lib/routes';
import {
  AppText,
  BacklitKeyboard,
  EmptyState,
  ErrorState,
  ListGroup,
  radius,
  Reveal,
  Screen,
  SectionHeader,
  spacing,
  Stage,
  useLayout,
} from '@/ui';

import { ContinueLearning } from './continue-learning';
import { HomeNotices } from './home-notices';
import { useHomeNotices } from './hooks';

export function HomeScreen() {
  const profile = useMyProfile();
  const notices = useHomeNotices();
  const courses = useCourses();
  const tests = useMyTests();
  const settings = useSettings();
  const centres = useCentres();
  const places = centrePlaces(centres.data ?? []);
  const { isWide } = useLayout();
  const now = useServerNow(tests.data?.clockOffsetMs ?? 0);
  const [boardWidth, setBoardWidth] = useState(0);
  // What moves by itself stops while another screen is in front of Home.
  const inFront = useIsFocused();
  const progress = useMyCourseProgress(inFront);
  const queryClient = useQueryClient();
  // Classes that are live or about to be. While Home is in front the list is read again every
  // minute or so, and YouTube is asked whether a class that is due has really started.
  const lives = useLiveLessons({ watch: inFront });
  useWatchLive(lives.data, inFront);

  const firstName = profile.data?.full_name?.split(' ')[0];
  const featured = tests.data ? pickFeaturedTest(tests.data.tests, now) : null;
  const phase = featured ? testPhase(featured, now) : null;
  const testIsNow = phase === 'open' || phase === 'in_progress' || phase === 'late_open';
  // Every other test that can be taken this minute: the card above shows only one.
  const alsoOpen = (tests.data ? groupTests(tests.data.tests, now).now : []).filter((test) => {
    const stands = testPhase(test, now);
    return test.id !== featured?.id && (stands === 'open' || stands === 'in_progress');
  });
  // Courses a student can open today; those coming soon are not counted.
  const courseCount = courses.data?.filter((course) => !course.comingSoon).length ?? 0;

  const greeting = (
    <View style={styles.greeting}>
      <AppText variant={isWide ? 'hero' : 'display'} color="onHero" accessibilityRole="header">
        {firstName ? `Namaste, ${firstName}` : 'Namaste'}
      </AppText>
      <AppText color="onHeroMuted">
        {courseCount > 0
          ? `${courseCount} course${courseCount === 1 ? '' : 's'} with video lessons, PDF notes and tests.`
          : 'Video lessons, PDF notes and tests from the centre.'}
      </AppText>
    </View>
  );
  const nextTest = featured ? (
    <NextTestCard test={featured} now={now} onOpen={() => router.push(routes.test(featured.id))} />
  ) : null;
  // A class that is on now is the most urgent thing on the page: it stands first.
  const live = <HomeLive lives={lives.data ?? []} now={now} />;
  // What the centre wants read first: today's class, an update to install, a holiday.
  const news = (
    <HomeNotices
      notices={notices.data ?? []}
      now={now}
      openCourseIds={courses.data ? new Set(courses.data.map((course) => course.id)) : undefined}
      playStoreUrl={settings.data?.play_store_url}
    />
  );

  return (
    <Screen
      edges={[]}
      width="wide"
      refreshing={courses.isRefetching}
      onRefresh={() => {
        void courses.refetch();
        void notices.refetch();
        void tests.refetch();
        void lives.refetch();
        void queryClient.invalidateQueries({ queryKey: documentsKeys.all });
      }}>
      {/* The page opens on the stage: the greeting, a class that is live, the centre's notices,
          and the test to know about first. */}
      <Stage paused={!inFront} style={[styles.stage, isWide && styles.stageWide]}>
        {isWide ? (
          <View style={styles.topRow}>
            <View style={styles.topText}>
              {greeting}
              {live}
              {news}
            </View>
            {nextTest ? (
              <View style={styles.topCard}>{nextTest}</View>
            ) : (
              // With no test to show, the keyboard keeps the greeting company.
              <View
                style={styles.topBoard}
                onLayout={(event) => setBoardWidth(event.nativeEvent.layout.width)}>
                {boardWidth > 0 ? <BacklitKeyboard width={boardWidth} paused={!inFront} /> : null}
              </View>
            )}
          </View>
        ) : (
          <>
            {greeting}
            {live}
            {/* A test that can be taken now has a clock running: it comes before the notices. */}
            {testIsNow ? nextTest : null}
            {news}
            {testIsNow ? null : nextTest}
          </>
        )}
      </Stage>

      {alsoOpen.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader
            title="Tests open now"
            description="You can take these this minute."
            action={{ label: 'All tests', onPress: () => router.push(routes.tests) }}
          />
          <ListGroup>
            {alsoOpen.map((test) => (
              <TestRow
                key={test.id}
                test={test}
                now={now}
                onPress={() => router.push(routes.test(test.id))}
              />
            ))}
          </ListGroup>
        </View>
      ) : null}

      <ContinueLearning />

      <HomeDocuments />

      <View style={styles.section}>
        <SectionHeader
          title="Courses"
          description="Pick one and start with its first lesson."
          action={
            courseCount > 0
              ? { label: 'See all', onPress: () => router.push(routes.courses) }
              : undefined
          }
        />
        {courses.isPending ? (
          <CourseGridSkeleton count={isWide ? 3 : 1} />
        ) : courses.isError ? (
          <ErrorState error={courses.error} onRetry={() => void courses.refetch()} />
        ) : courses.data.length === 0 ? (
          <EmptyState
            icon="school-outline"
            title="Courses are on their way"
            message="The centre is adding its first course. Check back soon."
          />
        ) : isWide ? (
          <CourseGrid
            courses={courses.data.slice(0, 6)}
            progress={progress}
            onOpen={(course) => router.push(routes.course(course.id))}
          />
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.strip}
            contentContainerStyle={styles.stripRow}>
            {courses.data.map((course, index) => (
              // The cards arrive one after another, from the left.
              <Reveal key={course.id} index={index + 1}>
                <CourseCard
                  course={course}
                  width={268}
                  progress={progress.get(course.id)}
                  onPress={() => router.push(routes.course(course.id))}
                />
              </Reveal>
            ))}
          </ScrollView>
        )}
      </View>

      {settings.data ? (
        <View style={styles.section}>
          <SectionHeader
            title="The centre"
            description={settings.data.timings ?? (places ? `Centres in ${places}` : undefined)}
            action={{ label: 'Contact', onPress: () => router.push(routes.contact) }}
          />
          <ContactActions settings={settings.data} />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stage: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.lg },
  stageWide: { padding: spacing.xxl },
  greeting: { gap: spacing.xs },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxl },
  topText: { flex: 1, minWidth: 0, gap: spacing.lg },
  topCard: { flex: 1, minWidth: 0, maxWidth: 520 },
  topBoard: { flex: 1, minWidth: 0, maxWidth: 420 },
  section: { gap: spacing.md },
  // react-native-web gives ScrollView flexGrow: 1, which stretches a horizontal strip (and
  // its cards) to the screen's full height. The strip also reaches the screen's edges, so
  // cards slide out from under the page padding instead of being cut off by it.
  strip: { flexGrow: 0, marginHorizontal: -spacing.lg },
  stripRow: {
    gap: spacing.md,
    alignItems: 'stretch',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xs,
  },
});
