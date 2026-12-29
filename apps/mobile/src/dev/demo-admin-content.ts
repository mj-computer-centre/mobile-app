// What the admin library and content editors read in dev-bypass mode: the same demo trees as the
// student screens (demo-content.ts), shaped as the admin queries return them. Development only.
import { toContentColor } from '@mcc/shared';
import type { QueryClient, QueryKey } from '@tanstack/react-query';

import {
  adminKeys,
  type ContentEntry,
  type LibraryLesson,
  type LibrarySection,
  type SectionDetail,
} from '@/features/admin';

import { demoCourses, demoGroups, demoLessons, type DemoItem } from './demo-content';
import { demoRating } from './demo-extras';
import { buildDemoTests } from './demo-tests';

const TEN_YEARS_MS = 10 * 365 * 24 * 60 * 60 * 1000;

/** Every list of things in the demo: each course's and each group's. */
const allItemLists = (): DemoItem[][] => [
  ...demoCourses.map((demo) => demo.items),
  ...demoGroups.map((group) => group.items),
];

/** How many courses and groups hold the thing `matches` picks out. */
function placesOf(matches: (item: DemoItem) => boolean): number {
  return allItemLists().filter((items) => items.some(matches)).length;
}

function entriesOf(
  parentId: string,
  items: DemoItem[],
  tests: ReturnType<typeof buildDemoTests>['records'],
): ContentEntry[] {
  return items.flatMap((item, index): ContentEntry[] => {
    const base = { entryId: `${parentId}:${index}`, position: index + 1 };
    switch (item.type) {
      case 'course': {
        const child = demoCourses.find((demo) => demo.record.id === item.id);
        return child
          ? [
              {
                ...base,
                type: 'course',
                id: child.record.id,
                title: child.record.title,
                isPublished: child.record.is_published,
                color: toContentColor(child.record.color),
                textColor: toContentColor(child.record.text_color),
              },
            ]
          : [];
      }
      case 'group': {
        const group = demoGroups.find((g) => g.id === item.id);
        return group
          ? [
              {
                ...base,
                type: 'group',
                id: group.id,
                title: group.title,
                description: group.description,
                level: group.level,
                color: group.color,
                textColor: group.textColor,
              },
            ]
          : [];
      }
      case 'lesson':
        return [{ ...base, type: 'lesson', lesson: item.lesson }];
      case 'test': {
        const test = tests.find((record) => record.id === item.testId);
        return test
          ? [
              {
                ...base,
                type: 'test',
                id: test.id,
                title: test.title,
                isPublished: test.is_published,
                startsAt: test.starts_at,
                endsAt: test.ends_at,
              },
            ]
          : [];
      }
    }
  });
}

/** Seeds the library (groups, videos and PDFs) and what every course and group holds. */
export function seedAdminContentCache(client: QueryClient): void {
  const set = (key: QueryKey, data: unknown) =>
    client.setQueryData(key, data, { updatedAt: Date.now() + TEN_YEARS_MS });
  const tests = buildDemoTests(Date.now()).records;

  const sections: LibrarySection[] = demoGroups.map((group) => ({
    id: group.id,
    title: group.title,
    description: group.description,
    level: group.level,
    placeCount: placesOf((item) => item.type === 'group' && item.id === group.id),
  }));
  const lessons: LibraryLesson[] = demoLessons.map((lesson, index) => {
    const stars = lesson.kind === 'video' ? demoRating(index) : null;
    return {
      id: lesson.id,
      kind: lesson.kind,
      title: lesson.title,
      youtubeVideoId: lesson.kind === 'video' ? lesson.youtubeVideoId : null,
      pdfPath: lesson.kind === 'pdf' ? `${lesson.id}.pdf` : null,
      sectionCount: placesOf((item) => item.type === 'lesson' && item.lesson.id === lesson.id),
      attachedToVideoCount: demoLessons.filter(
        (other) => other.kind === 'video' && other.notes?.id === lesson.id,
      ).length,
      live: null,
      rating:
        stars && stars.average !== null ? { average: stars.average, ratings: stars.ratings } : null,
    };
  });
  set(adminKeys.sections, sections);
  set(adminKeys.lessons, lessons);

  for (const group of demoGroups) {
    const detail: SectionDetail = {
      id: group.id,
      title: group.title,
      description: group.description,
      level: group.level,
      color: group.color,
      textColor: group.textColor,
    };
    set(adminKeys.section(group.id), detail);
    set(adminKeys.content('section', group.id), entriesOf(group.id, group.items, tests));
  }
  for (const demo of demoCourses)
    set(adminKeys.content('course', demo.record.id), entriesOf(demo.record.id, demo.items, tests));
}
