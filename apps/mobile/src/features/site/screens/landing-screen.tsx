import { formatWindow, type PublicTest } from '@mcc/shared';
import { router, useIsFocused } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { CourseGrid, useCourses } from '@/features/catalog';
import { CentreList, ContactActions, useCentres, useSettings } from '@/features/contact';
import { CalendarLeaf, testSize } from '@/features/tests';
import { PageTitle } from '@/lib/page-title';
import { routes } from '@/lib/routes';
import {
  AppText,
  BacklitKeyboard,
  Button,
  Icon,
  IconChip,
  gradients,
  KeyCap,
  keyframes,
  ListGroup,
  radius,
  SectionHeader,
  spacing,
  Stage,
  Stat,
  typography,
  useLayout,
  useMotion,
  useTheme,
  useTypewriter,
  type IconName,
} from '@/ui';

import { Section, SiteBody } from '../components/site-page';
import { useSiteStats, useUpcomingTests } from '../hooks';

const STEPS: { title: string; text: string }[] = [
  {
    title: 'Sign in with Google',
    text: 'One tap with your Gmail. Then tell the centre your name and mobile number.',
  },
  {
    title: 'Pick a course',
    text: 'Every course is split into units, lessons and chapters, each with short videos and notes.',
  },
  {
    title: 'Watch, read, take the test',
    text: 'Play the videos, open the notes, and check yourself with a timed test.',
  },
];

const INSIDE: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'play-circle-outline',
    title: 'Lessons play inside the app',
    text: 'Watch, pause and move to the next lesson without being sent to YouTube.',
  },
  {
    icon: 'file-document-outline',
    title: 'Notes for every unit',
    text: 'PDF notes sit next to the videos. In the Android app, a PDF you opened once opens again without internet.',
  },
  {
    icon: 'clipboard-text-clock-outline',
    title: 'Tests on a timer',
    text: 'Take a test in its time window, see your score at once, and check every answer after it ends.',
  },
  {
    icon: 'school-outline',
    title: 'Taught by your own centre',
    text: 'The lessons come from Mishra Ji Computer Centre, arranged unit by unit as the course is taught.',
  },
];

/** What the app holds, for the keyboard to write after the course names. All of it exists. */
const ALWAYS_TRUE = ['Video lessons', 'PDF notes', 'Timed tests'];
/** A longer course name would not fit the headline's first line on a phone. */
const LONGEST_TYPED = 16;
/** How long the light rests on each step of "How it works" before moving to the next. */
const STEP_LIGHT_MS = 1500;

/** The website's home page, for someone who has not signed in. */
export function LandingScreen() {
  const { isWide } = useLayout();
  const { colors } = useTheme();
  const { reduced } = useMotion();
  // What moves by itself stops while another page is in front of this one.
  const inFront = useIsFocused();
  const courses = useCourses();
  const stats = useSiteStats();
  const tests = useUpcomingTests();
  const settings = useSettings();
  const centres = useCentres();
  const [boardWidth, setBoardWidth] = useState(0);

  const signIn = () => router.push(routes.signIn);
  const openCourses = () => router.navigate(routes.courses);
  const names = courses.data?.slice(0, 3).map((course) => course.title) ?? [];
  // The keyboard writes the centre's own course names, then what every course has.
  const typed = useTypewriter(
    [...names.filter((name) => name.length <= LONGEST_TYPED), ...ALWAYS_TRUE],
    !reduced && inFront,
  );
  const playStoreUrl = settings.data?.play_store_url;
  const figures = stats.data
    ? [
        { value: stats.data.courses, label: stats.data.courses === 1 ? 'course' : 'courses' },
        { value: stats.data.videos, label: 'video lessons' },
        { value: stats.data.notes, label: 'PDF notes' },
        { value: stats.data.tests, label: stats.data.tests === 1 ? 'test' : 'tests' },
      ].filter((figure) => figure.value > 0)
    : [];

  return (
    <SiteBody>
      <PageTitle
        title="Computer courses in Makhdumpur, Jehanabad"
        description="Video lessons, PDF notes and timed tests for ADCA, DCA, Tally and more from Mishra Ji Computer Centre, Makhdumpur, Jehanabad, Bihar."
      />
      <Stage paused={!inFront}>
        <Section style={styles.hero}>
          <View style={isWide ? styles.heroWide : styles.heroPhone}>
            <View style={[styles.heroText, isWide && styles.heroTextWide]}>
              {/* Screen readers are given the sentence once; the letters being written are for the eye. */}
              <View
                accessible
                accessibilityRole="header"
                accessibilityLabel="Computer courses from Mishra Ji Computer Centre, on your phone">
                <View
                  style={[
                    styles.typedLine,
                    { minHeight: (isWide ? typography.hero : typography.display).lineHeight },
                  ]}>
                  <AppText variant={isWide ? 'hero' : 'display'} color="onHero" numberOfLines={1}>
                    {typed.text}
                  </AppText>
                  <Animated.View
                    style={[
                      styles.caret,
                      {
                        height: (isWide ? typography.hero : typography.display).fontSize,
                        backgroundColor: colors.accent,
                      },
                      reduced
                        ? null
                        : {
                            animationName: keyframes.caret,
                            animationDuration: 1000,
                            animationTimingFunction: 'linear',
                            animationIterationCount: 'infinite',
                          },
                    ]}
                  />
                </View>
                <AppText variant={isWide ? 'hero' : 'display'} color="onHero">
                  from Mishra Ji Computer Centre, on your phone
                </AppText>
              </View>
              <AppText color="onHeroMuted" style={styles.lead}>
                {names.length > 0
                  ? `Video lessons, PDF notes and timed tests for ${names.join(', ')} and more.`
                  : 'Video lessons, PDF notes and timed tests from the centre in Makhdumpur.'}{' '}
                Every course is free right now.
              </AppText>
              <View style={styles.heroActions}>
                <Button
                  label="Start learning"
                  variant="accent"
                  iconAfter="arrow-right"
                  onPress={signIn}
                />
                {playStoreUrl ? (
                  <Button
                    label="Get the Android app"
                    variant="secondary"
                    icon="google-play"
                    onPress={() => void Linking.openURL(playStoreUrl)}
                  />
                ) : (
                  <Button label="See the courses" variant="secondary" onPress={openCourses} />
                )}
              </View>
            </View>
            {/* The keyboard that writes the headline: it presses the key for each letter. */}
            <View
              style={isWide ? styles.heroBoardWide : styles.heroBoardPhone}
              onLayout={(event) => setBoardWidth(event.nativeEvent.layout.width)}>
              {boardWidth > 0 ? (
                // On a wide screen the board is larger than its column and runs off the stage.
                <BacklitKeyboard
                  width={isWide ? boardWidth * 1.32 : boardWidth}
                  pressed={typed.pressed}
                  paused={!inFront}
                />
              ) : null}
            </View>
          </View>

          {/* What is in the app today, counted from the database. */}
          {figures.length > 0 ? (
            <View
              style={[
                styles.figures,
                { backgroundColor: colors.heroRaised, borderColor: colors.heroEdge },
              ]}>
              {figures.map((figure) => (
                <Stat
                  key={figure.label}
                  value={figure.value}
                  label={figure.label}
                  size="lg"
                  color="onHero"
                  labelColor="onHeroMuted"
                  style={styles.figure}
                />
              ))}
            </View>
          ) : null}
        </Section>
      </Stage>

      {courses.data && courses.data.length > 0 ? (
        <Section arrives>
          <SectionHeader
            large
            title="Courses"
            description="Open a course to see its units and lessons."
            action={
              courses.data.length > 3 ? { label: 'See all', onPress: openCourses } : undefined
            }
          />
          <CourseGrid
            courses={courses.data.slice(0, 3)}
            onOpen={(course) => router.push(routes.course(course.id))}
          />
        </Section>
      ) : null}

      <Section background="surface" arrives>
        <SectionHeader large title="How it works" />
        <View style={[styles.steps, isWide && styles.row]}>
          {STEPS.map((step, index) => (
            <View key={step.title} style={styles.step}>
              {/* The light goes from key to key, in the order the steps are taken. */}
              <View>
                {reduced ? null : (
                  <Animated.View
                    style={[
                      styles.stepLight,
                      { backgroundImage: gradients.glowMarigold },
                      {
                        animationName: keyframes.backlight,
                        animationDuration: STEPS.length * STEP_LIGHT_MS,
                        animationDelay: index * STEP_LIGHT_MS,
                        animationTimingFunction: 'ease-in-out',
                        animationIterationCount: 'infinite',
                        animationFillMode: 'backwards',
                      },
                    ]}
                  />
                )}
                <KeyCap legend={String(index + 1)} size={44} tone="primary" />
              </View>
              <View style={styles.stepText}>
                <AppText variant="subheading">{step.title}</AppText>
                <AppText color="textMuted">{step.text}</AppText>
              </View>
            </View>
          ))}
        </View>
      </Section>

      <Section arrives>
        <SectionHeader large title="What you get" />
        <View style={styles.inside}>
          {INSIDE.map((item) => (
            <View key={item.title} style={[styles.insideItem, isWide && styles.insideItemWide]}>
              <IconChip name={item.icon} size={44} />
              <View style={styles.stepText}>
                <AppText variant="subheading">{item.title}</AppText>
                <AppText color="textMuted">{item.text}</AppText>
              </View>
            </View>
          ))}
        </View>
      </Section>

      {tests.data && tests.data.length > 0 ? (
        <Section background="surface" arrives>
          <SectionHeader
            large
            title="Tests coming up"
            description="Sign in to take a test when it opens."
            action={{ label: 'About tests', onPress: () => router.navigate(routes.tests) }}
          />
          <ListGroup>
            {tests.data.slice(0, 3).map((test) => (
              <PublicTestRow key={test.id} test={test} />
            ))}
          </ListGroup>
        </Section>
      ) : null}

      {settings.data && (centres.data?.length || settings.data.phone) ? (
        <Section arrives>
          <SectionHeader
            large
            title={centres.data && centres.data.length > 1 ? 'Visit a centre' : 'Visit the centre'}
            action={{ label: 'Contact', onPress: () => router.navigate(routes.contact) }}
          />
          <View style={[styles.visit, isWide && styles.row]}>
            <View style={styles.visitText}>
              <CentreList centres={centres.data ?? []} />
              {settings.data.timings ? (
                <Fact icon="clock-outline" text={settings.data.timings} />
              ) : null}
            </View>
            <View style={styles.visitActions}>
              <ContactActions settings={settings.data} />
            </View>
          </View>
        </Section>
      ) : null}
    </SiteBody>
  );
}

/** A test on the public site: when it is, how big it is. Taking it needs sign-in. */
export function PublicTestRow({ test }: { test: PublicTest }) {
  return (
    <View style={styles.testRow}>
      <CalendarLeaf date={test.startsAt} />
      <View style={styles.stepText}>
        <AppText variant="subheading" numberOfLines={2}>
          {test.title}
        </AppText>
        <AppText variant="caption" color="textMuted">
          {formatWindow(test.startsAt, test.endsAt)}
        </AppText>
        <AppText variant="caption" color="textMuted">
          {test.courseTitle ? `${test.courseTitle} · ` : ''}
          {testSize(test)}
        </AppText>
      </View>
    </View>
  );
}

function Fact({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.fact}>
      <Icon name={icon} size={20} color="textMuted" />
      <AppText style={styles.stepText}>{text}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  hero: { gap: spacing.xxl },
  heroPhone: { gap: spacing.xxl },
  heroWide: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxxl },
  heroText: { gap: spacing.lg },
  heroTextWide: { flex: 1.1, minWidth: 0 },
  // The line being written keeps its height while it is empty, so nothing below it moves.
  typedLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  caret: { width: 4, borderRadius: 2 },
  heroBoardWide: { flex: 1, minWidth: 0 },
  heroBoardPhone: { width: '100%' },
  lead: { fontSize: 17, lineHeight: 26, maxWidth: 560 },
  heroActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.sm },
  // A strip of glass on the stage.
  figures: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.xxxl,
    rowGap: spacing.lg,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.xl,
    borderWidth: 1,
  },
  figure: { minWidth: 96 },
  steps: { gap: spacing.xl },
  // A pool of light behind the step's key, larger than the key.
  stepLight: { position: 'absolute', top: -22, left: -22, width: 88, height: 88, opacity: 0.06 },
  step: { flex: 1, flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  stepText: { flex: 1, gap: spacing.xs / 2, minWidth: 0 },
  inside: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xl },
  insideItem: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start', width: '100%' },
  insideItemWide: { width: '47%' },
  testRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  visit: { gap: spacing.xl },
  visitText: { flex: 1, gap: spacing.md },
  visitActions: { flex: 1 },
  fact: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
});
