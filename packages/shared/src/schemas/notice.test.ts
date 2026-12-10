import { describe, expect, it } from 'vitest';

import { toHomeNotice } from '../home/notices';
import {
  noticeToForm,
  EMPTY_NOTICE_FORM,
  endOfIndiaDay,
  noticeFormPreview,
  noticeFormSchema,
  noticeFormToRow,
  noticeRowToForm,
  noticeStarterForm,
  type NoticeFormValues,
} from './notice';

const NOW = Date.parse('2026-12-06T10:00:00+05:30');
const form = (partial: Partial<NoticeFormValues>): NoticeFormValues => ({
  ...EMPTY_NOTICE_FORM,
  title: 'Holiday on Friday',
  ...partial,
});
const messages = (values: NoticeFormValues) => {
  const result = noticeFormSchema.safeParse(values);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
};

describe('notice form', () => {
  it('needs a heading, and keeps the heading and message short', () => {
    expect(messages(form({}))).toEqual([]);
    expect(messages(form({ title: '   ' }))).toEqual(['Enter a heading']);
    expect(messages(form({ title: 'a'.repeat(81) }))).toHaveLength(1);
    expect(messages(form({ body: 'a'.repeat(401) }))).toHaveLength(1);
  });

  it('asks for what the chosen button needs', () => {
    expect(messages(form({ linkKind: 'store' }))).toEqual([]);
    expect(messages(form({ linkKind: 'course' }))).toEqual(['Choose the course']);
    expect(messages(form({ linkKind: 'course', courseId: 'c1' }))).toEqual([]);
    expect(messages(form({ linkKind: 'url' }))).toEqual([
      'Paste a full link starting with https://',
    ]);
    expect(messages(form({ linkKind: 'url', linkUrl: 'http://plain.example' }))).toHaveLength(1);
    expect(messages(form({ linkKind: 'url', linkUrl: 'https://a.example/x y' }))).toHaveLength(1);
    expect(messages(form({ linkKind: 'url', linkUrl: ' https://forms.example/a ' }))).toEqual([]);
  });

  it('does not mind what was left behind under another button', () => {
    // The form hides these fields: an error on one would be a Save that does nothing.
    expect(messages(form({ linkKind: 'none', linkUrl: 'not a link' }))).toEqual([]);
    const long = `https://forms.example/${'a'.repeat(600)}`;
    expect(messages(form({ linkKind: 'url', linkUrl: long }))).toEqual(['This link is too long']);
    expect(messages(form({ linkKind: 'none', linkUrl: long }))).toEqual([]);
    expect(messages(form({ linkKind: 'store', linkUrl: long }))).toEqual([]);
    expect(messages(form({ linkKind: 'none', linkLabel: 'a'.repeat(40) }))).toEqual([]);
    expect(messages(form({ linkKind: 'store', linkLabel: 'a'.repeat(40) }))).toHaveLength(1);
  });

  it('saves only what belongs to the chosen button', () => {
    const left = { courseId: 'c1', linkUrl: ' https://forms.example/a ', linkLabel: ' Join ' };
    expect(noticeFormToRow(form({ ...left, linkKind: 'none' }))).toMatchObject({
      link_kind: 'none',
      course_id: null,
      link_url: null,
      link_label: null,
    });
    expect(noticeFormToRow(form({ ...left, linkKind: 'store' }))).toMatchObject({
      link_kind: 'store',
      course_id: null,
      link_url: null,
      link_label: 'Join',
    });
    expect(noticeFormToRow(form({ ...left, linkKind: 'course' }))).toMatchObject({
      course_id: 'c1',
      link_url: null,
    });
    expect(noticeFormToRow(form({ ...left, linkKind: 'url', linkLabel: ' ' }))).toMatchObject({
      course_id: null,
      link_url: 'https://forms.example/a',
      link_label: null,
    });
  });

  it('round-trips through the edit form', () => {
    const values = form({
      body: 'The centre is closed.',
      kind: 'important',
      linkKind: 'url',
      linkUrl: 'https://forms.example/a',
      linkLabel: 'Fill the form',
      audience: 'web',
      endsAt: '2026-12-11T18:29:00.000Z',
      isActive: false,
    });
    const row = { id: 'n1', ...noticeFormToRow(values) };
    expect(noticeRowToForm(row)).toEqual(values);
    expect(noticeToForm(toHomeNotice(row))).toEqual(values);
  });

  it('shows the form as students would see it', () => {
    const preview = noticeFormPreview(form({ linkKind: 'store' }));
    expect(preview).toMatchObject({ title: 'Holiday on Friday', link: { kind: 'store' } });
    // A web address still being typed has no button yet.
    const typing = noticeFormPreview(form({ linkKind: 'url', linkUrl: 'https:/' }));
    expect(typing.link).toEqual({ kind: 'none' });
  });
});

describe('notice starters', () => {
  it('ends a class notice at the end of the day in India', () => {
    expect(endOfIndiaDay(NOW)).toBe('2026-12-06T18:25:00.000Z');
    // Half past midnight in India is still the day before in UTC.
    expect(endOfIndiaDay(Date.parse('2026-12-07T00:30:00+05:30'))).toBe('2026-12-07T18:25:00.000Z');
    const start = noticeStarterForm('class', NOW);
    expect(start).toMatchObject({ kind: 'class', endsAt: '2026-12-06T18:25:00.000Z' });
    expect(messages(start)).toEqual([]);
  });

  it('gives an update notice its Play Store button, in the app only', () => {
    const start = noticeStarterForm('update', NOW);
    expect(start).toMatchObject({ kind: 'update', linkKind: 'store', audience: 'app' });
    expect(start.endsAt).toBeNull();
    expect(messages(start)).toEqual([]);
  });

  it('starts anything else empty', () => {
    expect(noticeStarterForm('blank', NOW)).toEqual(EMPTY_NOTICE_FORM);
  });
});
