import { formatDateTime, LEVEL_NAMES, type GroupLevel } from '@mcc/shared';

import { useCourses } from '@/features/catalog';

import { useLibraryLessons } from '../../lessons/hooks';
import { useLibrarySections } from '../../sections/hooks';
import { PickFromListModal, type PickableItem } from '../../shared/pick-from-list-modal';
import { useAdminTests } from '../../tests/hooks';
import type { ContentEntry, ContentItemType, ContentParent } from '../api';

export type PickWhat = 'group' | 'course' | 'lesson' | 'test';

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** "units, lessons or chapters", "chapters". */
export function levelWords(levels: readonly GroupLevel[], form: 'one' | 'many'): string {
  const words = levels.map((level) =>
    form === 'one' ? LEVEL_NAMES[level].toLowerCase() : `${LEVEL_NAMES[level].toLowerCase()}s`,
  );
  return words.length > 1
    ? `${words.slice(0, -1).join(', ')} or ${words.at(-1)}`
    : (words[0] ?? '');
}

export interface ContentPickerProps {
  what: PickWhat;
  parent: ContentParent;
  levels: readonly GroupLevel[];
  /** What the parent holds now, left out of the list. */
  entries: ContentEntry[];
  onPick: (itemType: ContentItemType, id: string) => void;
  onClose: () => void;
}

/**
 * A searchable list of things made earlier that can go into this course or group. Mounted only
 * while it is open, so the library lists load when they are needed.
 */
export function ContentPicker({
  what,
  parent,
  levels,
  entries,
  onPick,
  onClose,
}: ContentPickerProps) {
  const sections = useLibrarySections();
  const courses = useCourses({ includeDrafts: true });
  const lessons = useLibraryLessons();
  const tests = useAdminTests();

  const has = (type: ContentEntry['type'], id: string) =>
    entries.some(
      (entry) =>
        entry.type === type && (entry.type === 'lesson' ? entry.lesson.id : entry.id) === id,
    );

  const lists: Record<
    PickWhat,
    { title: string; items: PickableItem[] | undefined; empty: string; type: ContentItemType }
  > = {
    group: {
      title: `Add a ${levelWords(levels, 'one')}`,
      items: sections.data
        ?.filter((section) => levels.includes(section.level) && !has('group', section.id))
        .map((section) => ({
          id: section.id,
          title: section.title,
          subtitle: `${LEVEL_NAMES[section.level]} · ${
            section.placeCount ? `used in ${plural(section.placeCount, 'place')}` : 'not used yet'
          }`,
        })),
      empty: `No ${levelWords(levels, 'many')} left to add.`,
      type: 'section',
    },
    course: {
      title: 'Put a course inside this one',
      items: courses.data
        ?.filter((course) => course.id !== parent.id && !has('course', course.id))
        .map((course) => ({
          id: course.id,
          title: course.title,
          subtitle: course.isPublished ? 'Shown to students' : 'Draft',
        })),
      empty: 'No other course to add.',
      type: 'course',
    },
    lesson: {
      title: 'Add a video or PDF',
      items: lessons.data
        ?.filter((lesson) => !has('lesson', lesson.id))
        .map((lesson) => ({
          id: lesson.id,
          title: lesson.title,
          subtitle: lesson.kind === 'video' ? 'Video' : 'PDF',
        })),
      empty: 'Every video and PDF in the library is already here.',
      type: 'lesson',
    },
    test: {
      title: 'Add a test',
      items: tests.data
        ?.filter((test) => !has('test', test.id))
        .map((test) => ({
          id: test.id,
          title: test.title,
          subtitle: `${test.isPublished ? 'Shown to students' : 'Draft'} · opens ${formatDateTime(test.startsAt)}`,
        })),
      empty: 'No tests to add. Make one first with “Make a new test”.',
      type: 'test',
    },
  };
  const list = lists[what];

  return (
    <PickFromListModal
      visible
      title={list.title}
      items={list.items}
      emptyMessage={list.empty}
      onPick={(id) => onPick(list.type, id)}
      onClose={onClose}
    />
  );
}
