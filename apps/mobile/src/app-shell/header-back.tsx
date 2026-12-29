import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { routes } from '@/lib/routes';
import { Icon, spacing } from '@/ui';

interface UpTarget {
  href: Href;
  /** Where the arrow goes, for screen readers ("Back to Admin"). */
  label: string;
}

type Params = Record<string, unknown> | undefined;

const param = (params: Params, name: string) => {
  const value = params?.[name];
  return typeof value === 'string' && value ? value : undefined;
};

/**
 * Where a screen of the root stack goes "up" to when there is nothing to go back to: after the
 * page was refreshed, or opened from a link. Null for screens that must not have a back arrow
 * (the one-time form, a test being taken) and for those without a header.
 */
function rootUp(name: string, params: Params): UpTarget | null {
  const courseId = param(params, 'courseId');
  const testId = param(params, 'testId');
  switch (name) {
    case 'course/[courseId]':
      return { href: routes.courses, label: 'Back to Courses' };
    case 'part/[courseId]':
    case 'lesson/[lessonId]':
    case 'notes/[lessonId]':
      return courseId
        ? { href: routes.course(courseId), label: 'Back to the course' }
        : { href: routes.courses, label: 'Back to Courses' };
    case 'test/[testId]/index':
      return { href: routes.tests, label: 'Back to Tests' };
    case 'test/[testId]/review':
      return testId
        ? { href: routes.test(testId), label: 'Back to the test' }
        : { href: routes.tests, label: 'Back to Tests' };
    case 'test-series/[seriesId]':
      return { href: routes.testSeriesTab, label: 'Back to Tests' };
    case 'comment/[commentId]':
    case 'message/[messageId]':
      return { href: routes.notifications, label: 'Back to Notifications' };
    case 'document/[documentId]':
      return { href: routes.documents, label: 'Back to Documents' };
    case 'notifications':
    case 'documents':
      return { href: routes.home, label: 'Back to Home' };
    case 'privacy':
    case 'delete-account':
    case '+not-found':
      return { href: routes.home, label: 'Back to Home' };
    default:
      // sign-in, complete-profile, (tabs), manage (its own stack), test/[testId]/take.
      return null;
  }
}

/** The same for the admin screens: up to the list they were opened from. */
function manageUp(name: string, params: Params): UpTarget {
  const testId = param(params, 'testId');
  const courseId = param(params, 'courseId');
  if (name === 'test/[testId]/results' && testId) {
    return { href: routes.admin.test(testId), label: 'Back to the test' };
  }
  if (name === 'test/[testId]/attempt/[attemptId]' && testId) {
    return { href: routes.admin.testResults(testId), label: 'Back to the results' };
  }
  if (name.startsWith('test-series/')) {
    return { href: routes.admin.testSeriesList, label: 'Back to Series' };
  }
  if (name.startsWith('test/')) return { href: routes.admin.tests, label: 'Back to Tests' };
  if (name === 'student/[userId]')
    return { href: routes.admin.students, label: 'Back to Students' };
  if (name.startsWith('notice/')) {
    return { href: routes.admin.notices, label: 'Back to Home notices' };
  }
  if (name.startsWith('document/')) {
    return { href: routes.admin.documents, label: 'Back to Documents' };
  }
  if (name === 'section/[sectionId]') {
    return courseId
      ? { href: routes.admin.course(courseId), label: 'Back to the course' }
      : { href: routes.admin.library, label: 'Back to the Library' };
  }
  return { href: routes.admin.home, label: 'Back to Admin' };
}

function UpArrow({ href, label }: UpTarget) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={() => router.replace(href)}
      style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}>
      {/* The header's tint is the text colour (header-options.ts), as the arrow it stands in for. */}
      <Icon name="arrow-left" size={24} color="text" />
    </Pressable>
  );
}

/**
 * Header options that put an arrow where the back button would be when the stack has nothing to
 * go back to. A refreshed page (Ctrl+R) or a link opened in a new tab starts a fresh history, and
 * React Navigation then draws no back button; this arrow goes up to the screen's parent instead.
 */
export function upArrowOptions(
  stack: 'root' | 'manage',
  route: { name: string; params?: object | undefined },
  canGoBack: boolean,
) {
  if (canGoBack) return {};
  const params = route.params as Params;
  const target = stack === 'root' ? rootUp(route.name, params) : manageUp(route.name, params);
  if (!target) return {};
  return {
    headerLeft: () => <UpArrow href={target.href} label={target.label} />,
  };
}

const styles = StyleSheet.create({
  arrow: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, marginRight: spacing.sm },
  pressed: { opacity: 0.6 },
});
