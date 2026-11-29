import { notesBySection, type ContentNode } from '@mcc/shared';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { routes } from '@/lib/routes';
import { AppText, EmptyState, ListGroup, spacing } from '@/ui';

import { LessonRow } from './lesson-row';

/**
 * The Notes tab: every PDF here and in everything below it, under the unit, lesson or chapter it
 * belongs to. Notes that come with a video say which video. For reading without the videos.
 */
export function NotesList({
  courseId,
  nodes,
}: {
  courseId: string;
  nodes: readonly ContentNode[];
}) {
  const sections = notesBySection(nodes);
  if (sections.length === 0) {
    return (
      <EmptyState
        icon="file-document-outline"
        title="No notes here yet"
        message="When the centre adds PDF notes, they will all be listed here."
      />
    );
  }
  return (
    <View style={styles.list}>
      {sections.map((section) => (
        <View key={section.key ?? 'top'} style={styles.section}>
          {section.heading ? (
            <AppText variant="label" color="textMuted" accessibilityRole="header">
              {section.heading}
            </AppText>
          ) : null}
          <ListGroup>
            {section.notes.map((note) => (
              <LessonRow
                key={note.pdf.id}
                lesson={note.pdf}
                caption={note.video ? `With the video “${note.video.title}”` : undefined}
                onPress={() => router.push(routes.notes(courseId, note.pdf.id))}
              />
            ))}
          </ListGroup>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.xl },
  section: { gap: spacing.sm },
});
