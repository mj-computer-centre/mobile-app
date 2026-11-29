import { groupLabel, moveItem, type GroupLevel, type VideoLesson } from '@mcc/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { confirmAction } from '@/lib/platform/confirm';
import { routes } from '@/lib/routes';
import { AppText, Button, ErrorState, IconButton, ListGroup, SkeletonRows, spacing } from '@/ui';

import { ErrorNotice } from '../../shared/error-notice';
import { ReorderControls } from '../../shared/reorder-controls';
import type { ContentEntry, ContentParent } from '../api';
import { useContentActions, useContentEntries } from '../hooks';
import { AddContentSheet } from './add-content-sheet';
import { ContentEntryRow } from './content-entry-row';
import { VideoNotesSheet } from './video-notes-sheet';

/** "Unit 1 – Fundamentals" for groups, numbered among the parent's groups of the same level. */
function entryTitles(entries: ContentEntry[]): string[] {
  const counts = new Map<GroupLevel, number>();
  return entries.map((entry) => {
    switch (entry.type) {
      case 'group': {
        const number = (counts.get(entry.level) ?? 0) + 1;
        counts.set(entry.level, number);
        return groupLabel(entry.level, number, entry.title);
      }
      case 'lesson':
        return entry.lesson.title;
      default:
        return entry.title;
    }
  });
}

function emptyMessage(parent: ContentParent): string {
  if (parent.type === 'course')
    return 'Nothing here yet. Add units, videos, PDFs or tests, or put a whole course inside this one.';
  if (parent.level === 'chapter') return 'Nothing here yet. Add videos, PDFs or a test.';
  return `Nothing here yet. Add ${parent.level === 'unit' ? 'lessons, chapters' : 'chapters'}, videos, PDFs or a test.`;
}

/**
 * What a course, unit, lesson or chapter holds, in the order students see it: anything can be
 * moved up or down, taken out, or opened to edit; new things come from the Add sheet.
 */
export function ContentEditor({ parent }: { parent: ContentParent }) {
  const entries = useContentEntries(parent);
  const actions = useContentActions(parent);
  const [adding, setAdding] = useState(false);
  const [notesFor, setNotesFor] = useState<VideoLesson | null>(null);
  const busy = actions.reorder.isPending || actions.remove.isPending;
  const error =
    actions.add.error ?? actions.remove.error ?? actions.reorder.error ?? actions.createGroup.error;

  if (entries.isPending) return <SkeletonRows count={3} />;
  if (entries.isError)
    return <ErrorState error={entries.error} onRetry={() => void entries.refetch()} />;
  const list = entries.data;
  const titles = entryTitles(list);

  const remove = async (entry: ContentEntry, title: string) => {
    const ok = await confirmAction({
      title: `Take “${title}” out of ${parent.title}?`,
      message: 'It stays in the library and everywhere else it is used.',
      confirmLabel: 'Take out',
    });
    if (ok) actions.remove.mutate(entry.entryId);
  };

  const open = (entry: ContentEntry): (() => void) | undefined => {
    switch (entry.type) {
      case 'course':
        return () => router.push(routes.admin.course(entry.id));
      case 'group':
        return () => router.push(routes.admin.section(entry.id));
      case 'test':
        return () => router.push(routes.admin.test(entry.id));
      case 'lesson': {
        const { lesson } = entry;
        return lesson.kind === 'video' ? () => setNotesFor(lesson) : undefined;
      }
    }
  };

  return (
    <View style={styles.root}>
      {list.length === 0 ? (
        <AppText color="textMuted">{emptyMessage(parent)}</AppText>
      ) : (
        <ListGroup>
          {list.map((entry, index) => {
            const title = titles[index] ?? '';
            const lesson = entry.type === 'lesson' ? entry.lesson : null;
            return (
              <ContentEntryRow
                key={entry.entryId}
                entry={entry}
                title={title}
                onPress={open(entry)}
                accessibilityHint={
                  entry.type === 'lesson' ? 'Attaches notes to this video' : 'Opens it to edit'
                }
                controls={
                  <>
                    {lesson?.kind === 'video' ? (
                      <IconButton
                        icon="paperclip"
                        label={`Notes for ${lesson.title}`}
                        color="primary"
                        onPress={() => setNotesFor(lesson)}
                      />
                    ) : null}
                    <ReorderControls
                      itemLabel={title}
                      index={index}
                      count={list.length}
                      disabled={busy}
                      onMove={(from, to) =>
                        actions.reorder.mutate(moveItem(list, from, to).map((item) => item.entryId))
                      }
                      onRemove={() => void remove(entry, title)}
                      removeLabel="Take out"
                    />
                  </>
                }
              />
            );
          })}
        </ListGroup>
      )}

      <Button label="Add" icon="plus" onPress={() => setAdding(true)} />
      <ErrorNotice error={error} />

      <AddContentSheet
        visible={adding}
        parent={parent}
        entries={list}
        actions={actions}
        onClose={() => setAdding(false)}
      />
      <VideoNotesSheet video={notesFor} onClose={() => setNotesFor(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
});
