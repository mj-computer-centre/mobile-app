// Demo course content for the dev-bypass mode (see src/lib/dev-bypass.ts). Mirrors how the centre
// sets things up: courses made of units, lessons and chapters; videos with topic notes; PDFs;
// tests placed at any level; and a course made of other courses (ADCA = DCA + DFA + DDTP).
// The trees are turned into the same rows the database's `course_tree` and `public_course_tree`
// return and mapped with the app's own mappers, so demo screens behave like real ones.
// Development only; never used in a release bundle.
import {
  formatInr,
  toContentColor,
  toCourseDetail,
  toCourseOutline,
  type ContentColor,
  type ContentTreeRow,
  type CourseDetail,
  type CourseOutline,
  type CourseSummary,
  type GroupLevel,
  type Lesson,
  type PdfLesson,
  type PublicTreeRow,
  type TableRow,
  type VideoLesson,
  youtubeThumbnailUrl,
} from '@mcc/shared';

// Public videos that allow embedding: Google's own embed demo, and Blender's Big Buck Bunny.
const VIDEO_A = 'M7lc1UVf-VE';
const VIDEO_B = 'aqz-KE-bpKQ';
// W3C's public test PDF.
const SAMPLE_PDF = 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf';
const CREATED_AT = '2026-10-01T09:00:00.000Z';

export const demoId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function pdf(n: number, title: string): PdfLesson {
  return { kind: 'pdf', id: demoId(n), title, pdfUrl: SAMPLE_PDF, sizeBytes: 13264 };
}

function video(
  n: number,
  title: string,
  youtubeVideoId: string,
  durationSeconds: number,
  notes: PdfLesson | null = null,
): VideoLesson {
  return {
    kind: 'video',
    id: demoId(n),
    title,
    youtubeVideoId,
    durationSeconds,
    thumbnailUrl: youtubeThumbnailUrl(youtubeVideoId),
    notes,
  };
}

const notes = {
  computer: pdf(301, 'What is a computer – notes'),
  fundamentals: pdf(302, 'Fundamentals – complete notes'),
  parts: pdf(303, 'Parts of a computer – notes'),
  wordShortcuts: pdf(304, 'MS Word shortcuts'),
  partsDiagram: pdf(305, 'Parts of a computer – diagram'),
};

const lessons = {
  whatIsComputer: video(201, 'What is a computer?', VIDEO_A, 296, notes.computer),
  inputOutput: video(202, 'Input and output devices', VIDEO_B, 444),
  wordIntro: video(203, 'Getting started with MS Word', VIDEO_A, 362),
  mailMerge: video(204, 'Mail merge step by step', VIDEO_B, 512),
  excelBasics: video(205, 'Excel basics: rows, columns and cells', VIDEO_A, 410),
  parts: video(206, 'CPU, RAM and storage', VIDEO_B, 380, notes.parts),
  keyboard: video(207, 'Using the keyboard and mouse', VIDEO_A, 250),
  layers: video(208, 'Photoshop: working with layers', VIDEO_B, 420),
  corel: video(209, 'CorelDRAW basics', VIDEO_A, 360),
  tally: video(210, 'Tally Prime: creating a company', VIDEO_B, 300),
};

/** Every video and PDF in the library, including notes attached to videos. */
export const demoLessons: Lesson[] = [...Object.values(lessons), ...Object.values(notes)];

/** What a course or group holds, in order. */
export type DemoItem =
  | { type: 'course'; id: string }
  | { type: 'group'; id: string }
  | { type: 'lesson'; lesson: Lesson }
  | { type: 'test'; testId: string };

export interface DemoGroup {
  id: string;
  title: string;
  description: string;
  level: GroupLevel;
  /** The background colour the centre chose; most have none, as in a real course list. */
  color: ContentColor | null;
  /** The colour of its title, when the centre chose one. */
  textColor: ContentColor | null;
  items: DemoItem[];
}

const v = (lesson: Lesson): DemoItem => ({ type: 'lesson', lesson });
const g = (n: number): DemoItem => ({ type: 'group', id: demoId(n) });
const c = (n: number): DemoItem => ({ type: 'course', id: demoId(n) });
const t = (n: number): DemoItem => ({ type: 'test', testId: demoId(n) });

function group(
  n: number,
  level: GroupLevel,
  title: string,
  description: string,
  items: DemoItem[],
  color: ContentColor | null = null,
  textColor: ContentColor | null = null,
): DemoGroup {
  return { id: demoId(n), level, title, description, color, textColor, items };
}

export const demoGroups: DemoGroup[] = [
  group(101, 'unit', 'Fundamentals of Computer', 'Start here.', [
    v(lessons.whatIsComputer),
    g(111),
    v(lessons.inputOutput),
    v(notes.fundamentals),
  ]),
  group(
    111,
    'lesson',
    'Hardware',
    'The parts you can touch.',
    [g(121), v(lessons.keyboard)],
    'teal',
  ),
  group(
    121,
    'chapter',
    'Parts of a computer',
    '',
    [v(lessons.parts), v(notes.partsDiagram)],
    'yellow',
  ),
  group(
    102,
    'unit',
    'MS Word',
    '',
    [v(lessons.wordIntro), v(lessons.mailMerge), v(notes.wordShortcuts), t(401)],
    'blue',
    'red',
  ),
  group(103, 'unit', 'MS Excel', '', [v(lessons.excelBasics), t(405)], 'green'),
  group(104, 'unit', 'Tally Prime', 'Accounting with GST.', [v(lessons.tally), t(406)], 'orange'),
  group(105, 'unit', 'Photoshop', '', [v(lessons.layers)], 'violet'),
  group(106, 'unit', 'CorelDRAW', '', [v(lessons.corel)], null, 'violet'),
  // The simple shape: a unit of videos and notes, as most courses start.
  group(107, 'unit', 'Computer basics', '', [
    v(lessons.whatIsComputer),
    v(lessons.inputOutput),
    v(notes.fundamentals),
    t(403),
  ]),
];

export interface DemoCourse {
  record: TableRow<'courses'>;
  items: DemoItem[];
}

function course(
  n: number,
  title: string,
  shortDescription: string,
  durationText: string,
  originalPricePaise: number,
  isPublished: boolean,
  items: DemoItem[],
  comingSoon = false,
  color: ContentColor | null = null,
  textColor: ContentColor | null = null,
): DemoCourse {
  return {
    record: {
      id: demoId(n),
      title,
      short_description: shortDescription,
      duration_text: durationText,
      original_price_paise: originalPricePaise,
      price_paise: 0,
      is_paid: false,
      is_published: isPublished,
      coming_soon: comingSoon,
      color,
      text_color: textColor,
      about_points: [
        'Video lessons in Hindi',
        'PDF notes',
        `Worth ${formatInr(originalPricePaise)}, free for now`,
      ],
      sort_order: n,
      thumbnail_path: null,
      created_at: CREATED_AT,
      updated_at: CREATED_AT,
    },
    items,
  };
}

export const demoCourses: DemoCourse[] = [
  course(1, 'Basic Computer', 'Computer basics for beginners', '3 months', 299900, true, [
    g(107),
    g(102),
  ]),
  course(
    2,
    'DCA',
    'Diploma in Computer Applications',
    '6 months',
    799900,
    true,
    [g(101), g(102), g(103)],
    false,
    'orange',
    'violet',
  ),
  course(3, 'ADCA', 'Advanced Diploma in Computer Applications', '12 months', 1499900, true, [
    c(2),
    c(5),
    c(4),
    t(402),
    // A draft test: staff see it here, students do not.
    t(407),
  ]),
  course(
    4,
    'DDTP',
    'Diploma in Desktop Publishing',
    '6 months',
    699900,
    true,
    [g(105), g(106)],
    false,
    'pink',
  ),
  // A draft: staff see it in the course list, students do not; inside ADCA everyone sees it.
  course(5, 'DFA', 'Diploma in Financial Accounting', '6 months', 599900, false, [g(104)]),
  // Announced, not open yet: its card shows with a Coming soon mark.
  course(
    6,
    'Python',
    'Programming in Python, from the first line',
    '3 months',
    499900,
    true,
    [],
    true,
  ),
];

export function toSummary({ record }: DemoCourse): CourseSummary {
  return {
    id: record.id,
    title: record.title,
    shortDescription: record.short_description,
    imageUrl: null,
    durationText: record.duration_text,
    originalPricePaise: record.original_price_paise,
    pricePaise: record.price_paise,
    isPaid: record.is_paid,
    isPublished: record.is_published,
    comingSoon: record.coming_soon,
    color: toContentColor(record.color),
    textColor: toContentColor(record.text_color),
  };
}

/** The tests the tree refers to, as the demo builds them for "now". */
export type DemoTestRecord = Pick<
  TableRow<'tests'>,
  'id' | 'title' | 'description' | 'duration_minutes' | 'starts_at' | 'ends_at' | 'is_published'
>;

const EMPTY_ROW: Omit<
  ContentTreeRow,
  'key' | 'parent_key' | 'depth' | 'position' | 'item_type' | 'item_id' | 'title'
> = {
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
};

/**
 * The rows `course_tree` would return for this course: one per place, keyed by the path of ids.
 * Draft tests are left out unless `includeDrafts` (staff see them; students do not).
 */
function treeRows(
  items: readonly DemoItem[],
  tests: readonly DemoTestRecord[],
  includeDrafts: boolean,
  parentKey: string | null = null,
  depth = 0,
): ContentTreeRow[] {
  if (depth > 8) return [];
  return items.flatMap((item, position): ContentTreeRow[] => {
    const id =
      item.type === 'lesson' ? item.lesson.id : item.type === 'test' ? item.testId : item.id;
    const key = parentKey ? `${parentKey}.${id}` : id;
    const base = { key, parent_key: parentKey, depth, position, item_id: id };
    if (item.type === 'course') {
      const child = demoCourses.find((candidate) => candidate.record.id === item.id);
      if (!child) return [];
      return [
        {
          ...EMPTY_ROW,
          ...base,
          item_type: 'course',
          title: child.record.title,
          description: child.record.short_description,
          color: child.record.color,
          text_color: child.record.text_color,
        },
        ...treeRows(child.items, tests, includeDrafts, key, depth + 1),
      ];
    }
    if (item.type === 'group') {
      const child = demoGroups.find((candidate) => candidate.id === item.id);
      if (!child) return [];
      return [
        {
          ...EMPTY_ROW,
          ...base,
          item_type: 'section',
          title: child.title,
          description: child.description,
          level: child.level,
          color: child.color,
          text_color: child.textColor,
        },
        ...treeRows(child.items, tests, includeDrafts, key, depth + 1),
      ];
    }
    if (item.type === 'test') {
      const test = tests.find((candidate) => candidate.id === item.testId);
      if (!test || (!test.is_published && !includeDrafts)) return [];
      return [
        {
          ...EMPTY_ROW,
          ...base,
          item_type: 'test',
          title: test.title,
          description: test.description,
          test_duration_minutes: test.duration_minutes,
          test_starts_at: test.starts_at,
          test_ends_at: test.ends_at,
        },
      ];
    }
    const { lesson } = item;
    return [
      {
        ...EMPTY_ROW,
        ...base,
        item_type: 'lesson',
        title: lesson.title,
        lesson_kind: lesson.kind,
        ...(lesson.kind === 'video'
          ? {
              youtube_video_id: lesson.youtubeVideoId,
              duration_seconds: lesson.durationSeconds,
              thumbnail_url: lesson.thumbnailUrl,
              notes_id: lesson.notes?.id ?? null,
              notes_title: lesson.notes?.title ?? null,
              notes_pdf_path: lesson.notes ? 'sample.pdf' : null,
              notes_size_bytes: lesson.notes?.sizeBytes ?? null,
            }
          : { pdf_path: 'sample.pdf', pdf_size_bytes: lesson.sizeBytes }),
      },
    ];
  });
}

// Demo PDFs all open the same public sample file.
const DEMO_URLS = { mediaUrl: (stored: string) => stored, notesUrl: () => SAMPLE_PDF };

export function toDetail(
  demo: DemoCourse,
  tests: readonly DemoTestRecord[],
  includeDrafts: boolean,
): CourseDetail {
  return toCourseDetail(demo.record, treeRows(demo.items, tests, includeDrafts), DEMO_URLS);
}

/** What the public website may show of a course: titles only, as `public_course_tree` returns. */
export function outlineOf(demo: DemoCourse, tests: readonly DemoTestRecord[]): CourseOutline {
  const rows: PublicTreeRow[] = treeRows(demo.items, tests, false).map((row) => ({
    key: row.key,
    parent_key: row.parent_key,
    depth: row.depth,
    position: row.position,
    item_type: row.item_type,
    title: row.title,
    level: row.level,
    lesson_kind: row.lesson_kind,
    duration_seconds: row.duration_seconds,
    has_notes: row.notes_id !== null,
    test_duration_minutes: row.test_duration_minutes,
    color: row.color,
    text_color: row.text_color,
  }));
  return toCourseOutline(rows);
}
