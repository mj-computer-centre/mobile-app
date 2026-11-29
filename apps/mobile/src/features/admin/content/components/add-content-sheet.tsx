import { allowedChildLevels, LEVEL_NAMES, type GroupLevel } from '@mcc/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { routes } from '@/lib/routes';
import { IconChip, ListGroup, ListRow, Sheet, spacing, type IconName } from '@/ui';

import type { ContentEntry, ContentParent } from '../api';
import type { useContentActions } from '../hooks';
import { AddPdfPanel } from './add-pdf-panel';
import { AddYoutubePanel } from './add-youtube-panel';
import { ContentPicker, levelWords, type PickWhat } from './content-picker';
import { NewGroupForm } from './new-group-form';

type Mode =
  | { kind: 'menu' }
  | { kind: 'new'; level: GroupLevel }
  | { kind: 'youtube' }
  | { kind: 'pdf' }
  | { kind: 'pick'; what: PickWhat };

const HINTS: Record<GroupLevel, string> = {
  unit: 'A big part of a course, like MS Office',
  lesson: 'A topic, like Tables in MS Word',
  chapter: 'A small part of a lesson, like Merging cells',
};

export interface AddContentSheetProps {
  visible: boolean;
  parent: ContentParent;
  /** What the parent holds now, so pickers leave those out. */
  entries: ContentEntry[];
  actions: ReturnType<typeof useContentActions>;
  onClose: () => void;
}

/**
 * Everything that can go into a course, unit, lesson or chapter, and only that: a unit holds
 * lessons and chapters, a lesson holds chapters, a chapter holds videos, PDFs and tests; only a
 * course holds other courses. Anything can also hold videos, PDFs and tests.
 */
export function AddContentSheet({
  visible,
  parent,
  entries,
  actions,
  onClose,
}: AddContentSheetProps) {
  const [mode, setMode] = useState<Mode>({ kind: 'menu' });
  const levels = allowedChildLevels(
    parent.type === 'course' ? { type: 'course' } : { type: 'group', level: parent.level },
  );

  // A chapter's menu is short: videos, PDFs and tests only.
  const hasGroupOptions = levels.length > 0 || parent.type === 'course';

  const close = () => {
    setMode({ kind: 'menu' });
    onClose();
  };

  const option = (icon: IconName, title: string, subtitle: string, next: Mode | (() => void)) => (
    <ListRow
      key={title}
      title={title}
      subtitle={subtitle}
      leading={<IconChip name={icon} size={40} />}
      navigates
      onPress={() => (typeof next === 'function' ? next() : setMode(next))}
    />
  );

  const menu = (
    <ScrollView contentContainerStyle={styles.scroll}>
      {hasGroupOptions ? (
        <ListGroup>
          {levels.map((level) =>
            option('plus', `New ${LEVEL_NAMES[level].toLowerCase()}`, HINTS[level], {
              kind: 'new',
              level,
            }),
          )}
          {levels.length > 0
            ? option(
                'bookshelf',
                `A ${levelWords(levels, 'one')} already made`,
                'Change it once, and it changes everywhere it is used',
                { kind: 'pick', what: 'group' },
              )
            : null}
          {parent.type === 'course'
            ? option('school-outline', 'A whole course', 'Like DCA inside ADCA', {
                kind: 'pick',
                what: 'course',
              })
            : null}
        </ListGroup>
      ) : null}
      <ListGroup>
        {option('youtube', 'YouTube video or playlist', 'Paste a link', { kind: 'youtube' })}
        {option('file-upload-outline', 'Upload a PDF', 'Notes students can read', { kind: 'pdf' })}
        {option('play-box-multiple-outline', 'A video or PDF already added', 'From the library', {
          kind: 'pick',
          what: 'lesson',
        })}
      </ListGroup>
      <ListGroup>
        {option('clipboard-text-clock-outline', 'A test', 'One you have made', {
          kind: 'pick',
          what: 'test',
        })}
        {option(
          'clipboard-plus-outline',
          'Make a new test',
          'Then come back and add it here',
          () => {
            close();
            router.push(routes.admin.newTest);
          },
        )}
      </ListGroup>
    </ScrollView>
  );

  const sheetTitle =
    mode.kind === 'new'
      ? `New ${LEVEL_NAMES[mode.level].toLowerCase()}`
      : mode.kind === 'youtube'
        ? 'Add YouTube videos'
        : mode.kind === 'pdf'
          ? 'Upload a PDF'
          : `Add to ${parent.title}`;

  const body =
    mode.kind === 'new' ? (
      <NewGroupForm
        level={mode.level}
        saving={actions.createGroup.isPending}
        error={actions.createGroup.error}
        onCreate={(values) =>
          actions.createGroup.mutate({ level: mode.level, ...values }, { onSuccess: close })
        }
      />
    ) : mode.kind === 'youtube' ? (
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <AddYoutubePanel parent={parent} onAdded={close} />
      </ScrollView>
    ) : mode.kind === 'pdf' ? (
      <AddPdfPanel parent={parent} onAdded={close} />
    ) : (
      menu
    );

  return (
    <>
      <Sheet
        visible={visible && mode.kind !== 'pick'}
        onClose={close}
        title={sheetTitle}
        description={
          mode.kind === 'menu' ? 'New things go at the end; move them with the arrows.' : undefined
        }
        tall={(mode.kind === 'menu' && hasGroupOptions) || mode.kind === 'youtube'}
        closeLabel={mode.kind === 'menu' ? 'Close' : 'Cancel'}>
        {body}
      </Sheet>
      {visible && mode.kind === 'pick' ? (
        <ContentPicker
          what={mode.what}
          parent={parent}
          levels={levels}
          entries={entries}
          onPick={(itemType, id) => actions.add.mutate({ itemType, ids: [id] })}
          onClose={close}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { gap: spacing.lg, paddingBottom: spacing.xl },
});
