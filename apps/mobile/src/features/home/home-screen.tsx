import { centrePlaces } from '@mcc/shared';
import { router, useIsFocused } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  CourseCard,
  CourseGrid,
  CourseGridSkeleton,
  useBanners,
  useCourses,
} from '@/features/catalog';
import { ContactActions, useCentres, useSettings } from '@/features/contact';
import { useMyProfile } from '@/features/profile';
import { useMyCourseProgress } from '@/features/progress';
import { NextTestCard, pickFeaturedTest, useMyTests, useServerNow } from '@/features/tests';
import { routes } from '@/lib/routes';
import {
  AppText,
  BacklitKeyboard,
  EmptyState,
  ErrorState,
  radius,
  Reveal,
  Screen,
  SectionHeader,
  spacing,
  Stage,
  useLayout,
} from '@/ui';

import { BannerCarousel } from './banner-carousel';
import { ContinueLearning } from './continue-learning';

export function HomeScreen() {
  const profile = useMyProfile();
  const banners = useBanners();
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

  const firstName = profile.data?.full_name?.split(' ')[0];
  const featured = tests.data ? pickFeaturedTest(tests.data.tests, now) : null;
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

  return (
    <Screen
      edges={[]}
      width="wide"
      refreshing={courses.isRefetching}
      onRefresh={() => {
        void courses.refetch();
        void banners.refetch();
        void tests.refetch();
      }}>
      {/* The page opens on the stage: the greeting, and the test to know about first. */}
      <Stage paused={!inFront} style={[styles.stage, isWide && styles.stageWide]}>
        {isWide ? (
          <View style={styles.topRow}>
            <View style={styles.topText}>{greeting}</View>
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
            {nextTest}
          </>
        )}
      </Stage>

      <ContinueLearning />

      {banners.data && banners.data.length > 0 ? <BannerCarousel banners={banners.data} /> : null}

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
  topText: { flex: 1, minWidth: 0 },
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
