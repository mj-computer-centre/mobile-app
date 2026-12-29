import { describe, expect, it } from 'vitest';

import { toContentTree, toCourseDetail, type ContentTreeRow } from './mappers';
import {
  allowedChildLevels,
  countContent,
  describeCounts,
  findLessonContext,
  findNode,
  firstVideo,
  groupLabel,
  notesBySection,
  testsIn,
  totalVideoSeconds,
  trailTo,
} from './tree';

const urls = {
  mediaUrl: (path: string, width: number) => `https://cdn.test/media/${path}?w=${width}`,
  notesUrl: (path: string) => `https://cdn.test/notes/${path}`,
};

function row(
  partial: Partial<ContentTreeRow> & Pick<ContentTreeRow, 'key' | 'item_type' | 'title'>,
): ContentTreeRow {
  return {
    parent_key: null,
    depth: partial.key.split('.').length - 1,
    position: 0,
    item_id: partial.key,
    description: '',
    level: null,
    lesson_kind: null,
    youtube_video_id: null,
    duration_seconds: null,
    thumbnail_url: null,
    pdf_path: null,
    pdf_size_bytes: null,
    notes_id: null,
    notes_title: null,
    notes_pdf_path: null,
    notes_size_bytes: null,
    test_duration_minutes: null,
    test_starts_at: null,
    test_ends_at: null,
    color: null,
    text_color: null,
    ...partial,
  };
}

function video(
  key: string,
  parent: string | null,
  position: number,
  extra: Partial<ContentTreeRow> = {},
) {
  return row({
    key,
    parent_key: parent,
    position,
    item_type: 'lesson',
    item_id: `id-${key}`,
    title: `Video ${key}`,
    lesson_kind: 'video',
    youtube_video_id: `yt${key}`.padEnd(11, 'x'),
    duration_seconds: 300,
    ...extra,
  });
}

function pdf(key: string, parent: string | null, position: number) {
  return row({
    key,
    parent_key: parent,
    position,
    item_type: 'lesson',
    item_id: `id-${key}`,
    title: `Notes ${key}`,
    lesson_kind: 'pdf',
    pdf_path: `${key}.pdf`,
    pdf_size_bytes: 1024,
  });
}

// ADCA: a video straight in the course, the course DCA (Unit 1 Fundamentals, which holds
// Chapter 1 Parts and a video with notes; Unit 2 MS Word with a PDF) and a test. Rows arrive
// out of order to prove sorting.
const rows: ContentTreeRow[] = [
  row({
    key: 't',
    position: 2,
    item_type: 'test',
    title: 'Final test',
    test_duration_minutes: 30,
    test_starts_at: '2026-12-01T04:30:00Z',
    test_ends_at: '2026-12-01T06:30:00Z',
  }),
  row({ key: 'd', position: 1, item_type: 'course', title: 'DCA' }),
  row({
    key: 'd.w',
    parent_key: 'd',
    position: 1,
    item_type: 'section',
    title: 'MS Word',
    level: 'unit',
  }),
  pdf('d.w.p', 'd.w', 0),
  row({
    key: 'd.f',
    parent_key: 'd',
    position: 0,
    item_type: 'section',
    title: 'Fundamentals',
    level: 'unit',
  }),
  video('d.f.v', 'd.f', 1, {
    notes_id: 'id-notes',
    notes_title: 'Booting notes',
    notes_pdf_path: 'booting.pdf',
    notes_size_bytes: 2048,
  }),
  row({
    key: 'd.f.c',
    parent_key: 'd.f',
    position: 0,
    item_type: 'section',
    title: 'Parts',
    level: 'chapter',
  }),
  video('d.f.c.v', 'd.f.c', 0),
  video('intro', null, 0),
  // Its parent was hidden from this viewer: left out.
  video('gone.v', 'gone', 0),
];

const contents = toContentTree(rows, urls);

describe('toContentTree', () => {
  it('nests everything in teaching order', () => {
    expect(contents.map((node) => node.key)).toEqual(['intro', 'd', 't']);
    const dca = findNode(contents, 'd');
    expect(dca?.type === 'course' && dca.children.map((node) => node.key)).toEqual(['d.f', 'd.w']);
    const fundamentals = findNode(contents, 'd.f');
    expect(fundamentals?.type === 'group' && fundamentals.children.map((node) => node.key)).toEqual(
      ['d.f.c', 'd.f.v'],
    );
  });

  it('numbers units, lessons and chapters among their parent', () => {
    const labels = ['d.f', 'd.w', 'd.f.c'].map((key) => {
      const node = findNode(contents, key);
      return node?.type === 'group' ? node.label : null;
    });
    expect(labels).toEqual(['Unit 1 – Fundamentals', 'Unit 2 – MS Word', 'Chapter 1 – Parts']);
  });

  it('gives a video its notes and builds file links', () => {
    const node = findNode(contents, 'd.f.v');
    expect(node?.type === 'lesson' && node.lesson.kind === 'video' && node.lesson.notes).toEqual({
      kind: 'pdf',
      id: 'id-notes',
      title: 'Booting notes',
      pdfUrl: 'https://cdn.test/notes/booting.pdf',
      sizeBytes: 2048,
    });
  });

  it('leaves out what sits under a hidden parent', () => {
    expect(findNode(contents, 'gone.v')).toBeNull();
  });

  it('makes a course detail with its contents', () => {
    const course = toCourseDetail(
      {
        id: 'adca',
        title: 'ADCA',
        short_description: '',
        thumbnail_path: null,
        duration_text: '',
        original_price_paise: null,
        price_paise: 0,
        is_paid: false,
        is_published: true,
        coming_soon: false,
        color: 'teal',
        text_color: null,
        about_points: [],
      },
      rows,
      urls,
    );
    expect(course.contents).toHaveLength(3);
    expect(course.color).toBe('teal');
  });

  it('carries the colour the centre chose, and none for a name it does not know', () => {
    const coloured = toContentTree(
      [
        row({ key: 'c', item_type: 'course', title: 'DCA', color: 'teal' }),
        row({ key: 'c.u', parent_key: 'c', item_type: 'section', title: 'Word', color: 'violet' }),
        row({ key: 'c.u2', parent_key: 'c', item_type: 'section', title: 'Excel', position: 1 }),
        // A colour added by a newer build, read by this one.
        row({
          key: 'c.u3',
          parent_key: 'c',
          item_type: 'section',
          title: 'Tally',
          position: 2,
          color: 'magenta',
        }),
      ],
      urls,
    );
    expect(findNode(coloured, 'c')).toMatchObject({ type: 'course', color: 'teal' });
    expect(findNode(coloured, 'c.u')).toMatchObject({ type: 'group', color: 'violet' });
    expect(findNode(coloured, 'c.u2')).toMatchObject({ color: null });
    expect(findNode(coloured, 'c.u3')).toMatchObject({ color: null });
  });
});

describe('walking the tree', () => {
  const course = toCourseDetail(
    {
      id: 'adca',
      title: 'ADCA',
      short_description: '',
      thumbnail_path: null,
      duration_text: '',
      original_price_paise: null,
      price_paise: 0,
      is_paid: false,
      is_published: true,
      coming_soon: false,
      color: null,
      text_color: null,
      about_points: [],
    },
    rows,
    urls,
  );

  it('finds the first video and the total video time', () => {
    expect(firstVideo(contents)?.id).toBe('id-intro');
    expect(totalVideoSeconds(contents)).toBe(900);
  });

  it('knows where a lesson sits and what plays next, across units and courses', () => {
    const deep = findLessonContext(course, 'id-d.f.c.v');
    expect(deep?.parent?.key).toBe('d.f.c');
    expect(deep?.trail.map((node) => node.key)).toEqual(['d', 'd.f', 'd.f.c']);
    expect(deep?.nextVideo?.id).toBe('id-d.f.v');
    expect(findLessonContext(course, 'id-intro')?.parent).toBeNull();
    expect(findLessonContext(course, 'id-intro')?.siblings).toBe(course.contents);
    expect(findLessonContext(course, 'id-d.f.v')?.nextVideo).toBeNull();
    expect(findLessonContext(course, 'missing')).toBeNull();
  });

  it('gives the trail down to a container', () => {
    expect(trailTo(contents, 'd.f.c').map((node) => node.key)).toEqual(['d', 'd.f', 'd.f.c']);
    expect(trailTo(contents, 'nowhere')).toEqual([]);
  });

  it('collects notes by where they sit, including notes attached to videos', () => {
    const sections = notesBySection(contents);
    expect(sections.map((section) => section.heading)).toEqual([
      'DCA › Unit 1 – Fundamentals',
      'DCA › Unit 2 – MS Word',
    ]);
    expect(sections[0]?.notes.map((note) => [note.pdf.title, note.video?.title ?? null])).toEqual([
      ['Booting notes', 'Video d.f.v'],
    ]);
  });

  it('collects tests and counts what a block holds', () => {
    expect(testsIn(contents).map((placed) => placed.test.title)).toEqual(['Final test']);
    const counts = countContent(contents);
    expect(counts).toEqual({
      courses: 1,
      units: 2,
      lessons: 0,
      chapters: 1,
      videos: 3,
      notes: 2,
      tests: 1,
    });
    expect(describeCounts(counts)).toBe(
      '1 course · 2 units · 1 chapter · 3 videos · 2 PDFs · 1 test',
    );
  });
});

describe('levels', () => {
  it('lets a course hold every level and a group only smaller ones', () => {
    expect(allowedChildLevels({ type: 'course' })).toEqual(['unit', 'lesson', 'chapter']);
    expect(allowedChildLevels({ type: 'group', level: 'unit' })).toEqual(['lesson', 'chapter']);
    expect(allowedChildLevels({ type: 'group', level: 'lesson' })).toEqual(['chapter']);
    expect(allowedChildLevels({ type: 'group', level: 'chapter' })).toEqual([]);
  });

  it('labels a group by level and number', () => {
    expect(groupLabel('lesson', 2, 'Tables')).toBe('Lesson 2 – Tables');
  });
});
