import { noticesFor, type HomeNotice } from '@mcc/shared';
import { router } from 'expo-router';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { storePageUrl } from '@/lib/platform/store-page';
import { routes } from '@/lib/routes';
import { Reveal, spacing } from '@/ui';

import { NoticeCard } from './notice-card';

/**
 * The centre's notices for this place (the app, or the website), inside the greeting on Home.
 * Nothing at all while there are none, so the greeting keeps its shape.
 *
 * A notice's button opens the app's Play Store page, a course, or the web address the centre
 * typed. A course the student cannot open (a draft, or one taken away since) shows no button.
 */
export function HomeNotices({
  notices,
  now,
  openCourseIds,
  playStoreUrl,
}: {
  /** Every notice this person was given, in the centre's order. */
  notices: readonly HomeNotice[];
  /** The time, kept by Home: a notice comes down the moment its end time passes. */
  now: number;
  /** The courses this person can open; undefined while they load. */
  openCourseIds: ReadonlySet<string> | undefined;
  /** The Play Store link from Centre details, when the centre saved one. */
  playStoreUrl: string | null | undefined;
}) {
  const shown = noticesFor(notices, Platform.OS === 'web' ? 'web' : 'app', now);
  if (shown.length === 0) return null;

  const opener = (notice: HomeNotice): (() => void) | undefined => {
    const { link } = notice;
    if (link.kind === 'none') return undefined;
    if (link.kind === 'course') {
      return openCourseIds?.has(link.courseId)
        ? () => router.push(routes.course(link.courseId))
        : undefined;
    }
    const url = link.kind === 'store' ? storePageUrl(playStoreUrl) : link.url;
    return () => void Linking.openURL(url);
  };

  return (
    <View style={styles.list}>
      {shown.map((notice, index) => (
        <Reveal key={notice.id} index={index}>
          <NoticeCard notice={notice} onOpen={opener(notice)} />
        </Reveal>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
});
