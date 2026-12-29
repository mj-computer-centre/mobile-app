import { courseCardProgress, type CourseProgress, type CourseSummary } from '@mcc/shared';
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Badge,
  Icon,
  Key,
  keyDepth,
  ProgressBar,
  radius,
  spacing,
  useTheme,
  useTint,
} from '@/ui';

import { CourseCover } from './course-cover';
import { PriceTag } from './price-tag';

export interface CourseCardProps {
  course: CourseSummary;
  onPress: () => void;
  /** Fixed width for horizontal rows; omit to fill the column. */
  width?: number;
  /** Grow to the height of its grid row, so cards side by side line up. */
  stretch?: boolean;
  showDraftBadge?: boolean;
  /** The signed-in student's progress in it: a bar at the bottom once they have started. */
  progress?: CourseProgress | undefined;
}

/**
 * A course, as a large key: pressing it opens the course. When the centre has chosen a colour
 * for the course, the key's face takes it as its background.
 */
export function CourseCard({
  course,
  onPress,
  width,
  stretch,
  showDraftBadge,
  progress,
}: CourseCardProps) {
  const { colors, dark } = useTheme();
  const tint = useTint(course.color);
  const titleInk = useTint(course.textColor)?.ink;
  const done = course.comingSoon ? null : courseCardProgress(progress);
  return (
    <Key
      tone="neutral"
      // A dark key stands on a darker edge, whatever its colour; a light one on its own line.
      tint={tint ? { face: tint.soft, edge: dark ? colors.keyEdge : tint.line } : undefined}
      depth={keyDepth.lg}
      cornerRadius={radius.lg}
      lifts
      onPress={onPress}
      accessibilityLabel={[course.title, course.comingSoon ? 'coming soon' : null, done?.label]
        .filter(Boolean)
        .join(', ')}
      accessibilityHint="Opens the course"
      style={width ? { width } : stretch ? styles.stretch : undefined}
      faceStyle={[styles.face, tint ? { borderWidth: 1, borderColor: tint.line } : null]}>
      <View>
        <CourseCover title={course.title} imageUrl={course.imageUrl} color={course.color} />
        {course.comingSoon ? (
          <View style={styles.flag}>
            <Badge label="Coming soon" tone="accent" icon="clock-outline" />
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <AppText
          variant="heading"
          numberOfLines={1}
          style={titleInk ? { color: titleInk } : undefined}>
          {course.title}
        </AppText>
        {course.shortDescription ? (
          <AppText variant="caption" color="textMuted" numberOfLines={2}>
            {course.shortDescription}
          </AppText>
        ) : null}
        <View style={styles.footer}>
          <PriceTag pricePaise={course.pricePaise} originalPricePaise={course.originalPricePaise} />
          {course.durationText ? (
            <View style={styles.duration}>
              <Icon name="calendar-month-outline" size={15} color="textMuted" />
              <AppText variant="caption" color="textMuted">
                {course.durationText}
              </AppText>
            </View>
          ) : null}
        </View>
        {showDraftBadge && !course.isPublished ? (
          <Badge label="Draft: students can’t see it" tone="warning" icon="pencil-outline" />
        ) : null}
        {done ? (
          <View style={styles.progress}>
            <ProgressBar
              value={done.share}
              height={6}
              color={done.finished ? 'success' : 'primary'}
            />
            <AppText
              variant="caption"
              color={done.finished ? 'success' : 'textMuted'}
              numberOfLines={1}>
              {done.label}
            </AppText>
          </View>
        ) : null}
      </View>
    </Key>
  );
}

const styles = StyleSheet.create({
  stretch: { flexGrow: 1 },
  face: {
    flexGrow: 1,
    alignItems: 'stretch',
    justifyContent: 'flex-start',
    overflow: 'hidden',
  },
  body: { padding: spacing.lg, gap: spacing.xs, flexGrow: 1 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: 'auto',
    paddingTop: spacing.md,
  },
  duration: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  // Top right: covers without a picture print the course's short name at the top left.
  flag: { position: 'absolute', top: spacing.md, right: spacing.md },
  progress: { gap: spacing.xs, paddingTop: spacing.sm },
});
