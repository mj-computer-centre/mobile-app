import { countContent, formatDuration, totalVideoSeconds, type ContentNode } from '@mcc/shared';
import { StyleSheet, View } from 'react-native';

import { AppText, Icon, spacing, type IconName } from '@/ui';

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** What a course or part of one holds, at a glance: units, videos, notes, tests, video time. */
export function ContentFacts({
  nodes,
  durationText,
}: {
  nodes: readonly ContentNode[];
  /** "6 months", for a course. */
  durationText?: string | undefined;
}) {
  const counts = countContent(nodes);
  const seconds = totalVideoSeconds(nodes);
  const facts: { icon: IconName; text: string }[] = [];
  if (counts.courses)
    facts.push({ icon: 'school-outline', text: plural(counts.courses, 'course', 'courses') });
  if (counts.units)
    facts.push({ icon: 'view-list-outline', text: plural(counts.units, 'unit', 'units') });
  if (counts.lessons)
    facts.push({ icon: 'book-outline', text: plural(counts.lessons, 'lesson', 'lessons') });
  if (counts.chapters)
    facts.push({ icon: 'bookmark-outline', text: plural(counts.chapters, 'chapter', 'chapters') });
  if (counts.videos)
    facts.push({ icon: 'play-circle-outline', text: plural(counts.videos, 'video', 'videos') });
  if (counts.notes)
    facts.push({ icon: 'file-document-outline', text: plural(counts.notes, 'PDF', 'PDFs') });
  if (counts.tests)
    facts.push({
      icon: 'clipboard-text-clock-outline',
      text: plural(counts.tests, 'test', 'tests'),
    });
  if (seconds > 0)
    facts.push({ icon: 'clock-outline', text: `${formatDuration(seconds)} of video` });
  if (durationText) facts.push({ icon: 'calendar-month-outline', text: `${durationText} course` });
  if (facts.length === 0) return null;

  return (
    <View style={styles.facts}>
      {facts.map((fact) => (
        <View key={fact.text} style={styles.fact}>
          <Icon name={fact.icon} size={17} color="textMuted" />
          <AppText variant="caption" color="textMuted">
            {fact.text}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.xs },
  fact: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
