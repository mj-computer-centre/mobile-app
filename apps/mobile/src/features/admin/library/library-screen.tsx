import { formatStars, GROUP_LEVELS, LEVEL_NAMES, toAppError, type GroupLevel } from '@mcc/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { confirmAction, showMessage } from '@/lib/platform/confirm';
import { routes } from '@/lib/routes';
import {
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  IconChip,
  ListGroup,
  ListRow,
  Screen,
  SearchField,
  type Segment,
  SegmentedControl,
  SkeletonRows,
} from '@/ui';

import { LEVEL_ICONS } from '../content/components/content-entry-row';
import type { LibraryLesson } from '../lessons/api';
import { useDeleteLesson, useLibraryLessons } from '../lessons/hooks';
import { useDeleteSection, useLibrarySections } from '../sections/hooks';
import { NewGroupSheet } from './new-group-sheet';
import { RenameLessonSheet } from './rename-lesson-sheet';

type Tab = 'groups' | 'lessons';
type LevelFilter = 'all' | GroupLevel;

const TABS: readonly Segment<Tab>[] = [
  { value: 'groups', label: 'Units and more' },
  { value: 'lessons', label: 'Videos and PDFs' },
];

const LEVEL_FILTERS: readonly Segment<LevelFilter>[] = [
  { value: 'all', label: 'All' },
  ...GROUP_LEVELS.map((level) => ({ value: level, label: `${LEVEL_NAMES[level]}s` })),
];

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

function lessonSubtitle(lesson: LibraryLesson): string {
  return [
    lesson.live === 'live'
      ? 'Live class, on now'
      : lesson.live === 'upcoming'
        ? 'Live class, still to start'
        : lesson.kind === 'video'
          ? 'Video'
          : 'PDF',
    // What students think of the video: "★ 4.5 from 23".
    lesson.rating ? `★ ${formatStars(lesson.rating.average)} from ${lesson.rating.ratings}` : null,
    lesson.sectionCount ? `used in ${plural(lesson.sectionCount, 'place')}` : 'not used yet',
    lesson.attachedToVideoCount
      ? `notes for ${plural(lesson.attachedToVideoCount, 'video')}`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function LibraryScreen() {
  const [tab, setTab] = useState<Tab>('groups');
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all');
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');
  const [renaming, setRenaming] = useState<LibraryLesson | null>(null);
  const sections = useLibrarySections();
  const lessons = useLibraryLessons();
  const deleteSection = useDeleteSection();
  const deleteLesson = useDeleteLesson();
  const needle = search.trim().toLowerCase();

  const confirmDeleteSection = async (id: string, title: string, placeCount: number) => {
    const ok = await confirmAction({
      title: `Delete ${title}?`,
      message:
        placeCount > 0
          ? `It is used in ${plural(placeCount, 'place')} and will disappear from them. What it holds stays in the library.`
          : 'It is not used anywhere. What it holds stays in the library.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (ok)
      deleteSection.mutate(id, {
        onError: (e) => showMessage('Could not delete', toAppError(e).message),
      });
  };

  const confirmDeleteLesson = async (lesson: LibraryLesson) => {
    const used = lesson.sectionCount + lesson.attachedToVideoCount;
    const ok = await confirmAction({
      title: `Delete “${lesson.title}”?`,
      message:
        used > 0
          ? `It is used in ${plural(used, 'place')} and will disappear from all of them.`
          : 'It is not used anywhere.',
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (ok)
      deleteLesson.mutate(lesson, {
        onError: (e) => showMessage('Could not delete', toAppError(e).message),
      });
  };

  const active = tab === 'groups' ? sections : lessons;
  const matches = (title: string) => !needle || title.toLowerCase().includes(needle);
  const groups = (sections.data ?? []).filter(
    (section) => matches(section.title) && (levelFilter === 'all' || section.level === levelFilter),
  );
  const items = (lessons.data ?? []).filter((lesson) => matches(lesson.title));

  return (
    <Screen edges={[]} refreshing={active.isRefetching} onRefresh={() => void active.refetch()}>
      <SegmentedControl
        accessibilityLabel="What to show"
        segments={TABS}
        value={tab}
        onChange={setTab}
      />
      {tab === 'groups' ? (
        <>
          <SegmentedControl
            accessibilityLabel="Which level"
            segments={LEVEL_FILTERS}
            value={levelFilter}
            onChange={setLevelFilter}
          />
          <Button
            label="New unit, lesson or chapter"
            icon="plus"
            variant="secondary"
            onPress={() => setCreating(true)}
          />
        </>
      ) : null}
      <SearchField
        placeholder={
          tab === 'groups' ? 'Search units, lessons and chapters' : 'Search videos and PDFs'
        }
        value={search}
        onChangeText={setSearch}
      />

      {active.isPending ? (
        <SkeletonRows count={5} />
      ) : active.isError ? (
        <ErrorState error={active.error} onRetry={() => void active.refetch()} />
      ) : tab === 'groups' ? (
        groups.length === 0 ? (
          <EmptyState
            icon="view-list-outline"
            title={needle || levelFilter !== 'all' ? 'Nothing matches' : 'Nothing here yet'}
            message={
              needle || levelFilter !== 'all'
                ? undefined
                : 'Units, lessons and chapters are made inside a course, or here with the button above.'
            }
          />
        ) : (
          <ListGroup>
            {groups.map((group) => (
              <ListRow
                key={group.id}
                title={group.title}
                subtitle={`${LEVEL_NAMES[group.level]} · ${
                  group.placeCount ? `used in ${plural(group.placeCount, 'place')}` : 'not used yet'
                }`}
                leading={<IconChip name={LEVEL_ICONS[group.level]} tone="primary" size={40} />}
                onPress={() => router.push(routes.admin.section(group.id))}
                accessibilityHint="Opens it to edit what it holds"
                trailing={
                  <IconButton
                    icon="delete-outline"
                    label={`Delete ${group.title}`}
                    color="danger"
                    onPress={() =>
                      void confirmDeleteSection(group.id, group.title, group.placeCount)
                    }
                  />
                }
              />
            ))}
          </ListGroup>
        )
      ) : items.length === 0 ? (
        <EmptyState
          icon="play-box-multiple-outline"
          title={needle ? 'Nothing matches' : 'No videos or PDFs yet'}
          message={needle ? undefined : 'They are added inside a course, unit, lesson or chapter.'}
        />
      ) : (
        <ListGroup>
          {items.map((lesson) => (
            <ListRow
              key={lesson.id}
              title={lesson.title}
              subtitle={lessonSubtitle(lesson)}
              leading={
                <IconChip
                  name={lesson.kind === 'video' ? 'play-circle-outline' : 'file-document-outline'}
                  tone={lesson.kind === 'video' ? 'primary' : 'danger'}
                  size={40}
                />
              }
              trailing={
                <View style={styles.actions}>
                  <IconButton
                    icon="pencil"
                    label={`Rename ${lesson.title}`}
                    onPress={() => setRenaming(lesson)}
                  />
                  <IconButton
                    icon="delete-outline"
                    label={`Delete ${lesson.title}`}
                    color="danger"
                    onPress={() => void confirmDeleteLesson(lesson)}
                  />
                </View>
              }
            />
          ))}
        </ListGroup>
      )}
      <RenameLessonSheet lesson={renaming} onClose={() => setRenaming(null)} />
      <NewGroupSheet visible={creating} onClose={() => setCreating(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row' },
});
