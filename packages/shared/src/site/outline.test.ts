import { describe, expect, it } from 'vitest';

import { toCourseOutline, type PublicTreeRow } from './outline';

function row(
  partial: Partial<PublicTreeRow> & Pick<PublicTreeRow, 'key' | 'item_type' | 'title'>,
): PublicTreeRow {
  return {
    parent_key: null,
    depth: partial.key.split('.').length - 1,
    position: 0,
    level: null,
    lesson_kind: null,
    duration_seconds: null,
    has_notes: null,
    test_duration_minutes: null,
    color: null,
    text_color: null,
    ...partial,
  };
}

describe('course outline for the website', () => {
  // ADCA holds the course DCA (with two units) and a test; rows arrive out of order.
  const outline = toCourseOutline([
    row({
      key: 't',
      item_type: 'test',
      title: 'Final test',
      position: 1,
      test_duration_minutes: 30,
    }),
    row({
      key: 'd.x',
      parent_key: 'd',
      item_type: 'section',
      title: 'MS Excel',
      level: 'unit',
      position: 1,
    }),
    row({ key: 'd', item_type: 'course', title: 'DCA', position: 0, color: 'teal' }),
    row({
      key: 'd.w',
      parent_key: 'd',
      item_type: 'section',
      title: 'MS Word',
      level: 'unit',
      position: 0,
      color: 'violet',
    }),
    row({
      key: 'd.w.c',
      parent_key: 'd.w',
      item_type: 'section',
      title: 'Tables',
      level: 'chapter',
      position: 1,
    }),
    row({
      key: 'd.w.v',
      parent_key: 'd.w',
      item_type: 'lesson',
      title: 'Mail merge',
      lesson_kind: 'video',
      duration_seconds: 300,
      has_notes: true,
      position: 0,
    }),
    row({
      key: 'd.w.c.p',
      parent_key: 'd.w.c',
      item_type: 'lesson',
      title: 'Tables notes',
      lesson_kind: 'pdf',
    }),
  ]);

  it('builds the tree in teaching order, at every depth', () => {
    expect(outline.contents.map((node) => node.type)).toEqual(['course', 'test']);
    const dca = outline.contents[0];
    expect(
      dca?.type === 'course' && dca.children.map((node) => node.type === 'group' && node.label),
    ).toEqual(['Unit 1 – MS Word', 'Unit 2 – MS Excel']);
    const word = dca?.type === 'course' ? dca.children[0] : undefined;
    expect(
      word?.type === 'group' &&
        word.children.map((node) => (node.type === 'group' ? node.label : node.title)),
    ).toEqual(['Mail merge', 'Chapter 1 – Tables']);
  });

  it('carries the colours the centre chose', () => {
    const dca = outline.contents[0];
    expect(dca).toMatchObject({ type: 'course', color: 'teal' });
    const units = dca?.type === 'course' ? dca.children : [];
    expect(units.map((node) => (node.type === 'group' ? node.color : 'not a group'))).toEqual([
      'violet',
      null,
    ]);
  });

  it('counts what the course holds, with notes attached to videos', () => {
    expect(outline).toMatchObject({
      courseCount: 1,
      unitCount: 2,
      videoCount: 1,
      pdfCount: 2,
      testCount: 1,
      totalVideoSeconds: 300,
    });
  });

  it('leaves out rows whose parent is missing', () => {
    expect(
      toCourseOutline([
        row({ key: 'a.b', parent_key: 'a', item_type: 'section', title: 'Lost', level: 'unit' }),
      ]).contents,
    ).toEqual([]);
  });
});
