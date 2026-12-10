import { describe, expect, it } from 'vitest';

import {
  documentFormSchema,
  documentFormToRow,
  documentToForm,
  EMPTY_DOCUMENT_FORM,
} from '../schemas/document';
import {
  branchInEffect,
  documentsFor,
  hasBranchDocuments,
  shortCentreName,
  toCentreDocument,
  type CentreDocument,
} from './documents';

const ID = '1AbCdEfGhIjKlMnOpQrStUvWxYz012345';
const CENTRE_A = '00000000-0000-4000-8000-0000000000a1';
const CENTRE_B = '00000000-0000-4000-8000-0000000000b1';

function doc(over: Partial<CentreDocument> & { id: string }): CentreDocument {
  return {
    title: over.id,
    centreId: null,
    drive: { kind: 'file', id: ID },
    isActive: true,
    createdAt: '2026-12-01T00:00:00Z',
    ...over,
  };
}

describe('toCentreDocument', () => {
  const row = {
    id: 'd1',
    title: 'Time table',
    centre_id: CENTRE_A,
    drive_kind: 'spreadsheet',
    drive_id: ID,
    is_active: true,
    created_at: '2026-12-01T00:00:00Z',
  };

  it('maps a row', () => {
    expect(toCentreDocument(row)).toEqual({
      id: 'd1',
      title: 'Time table',
      centreId: CENTRE_A,
      drive: { kind: 'spreadsheet', id: ID },
      isActive: true,
      createdAt: '2026-12-01T00:00:00Z',
    });
  });

  it('opens nothing for a kind it does not know, or an id that is not one', () => {
    expect(toCentreDocument({ ...row, drive_kind: 'folder' }).drive).toBeNull();
    expect(toCentreDocument({ ...row, drive_id: 'x/../y' }).drive).toBeNull();
  });
});

describe('documentsFor', () => {
  const all = [
    doc({ id: 'a-old', centreId: CENTRE_A, createdAt: '2026-11-01T00:00:00Z' }),
    doc({ id: 'everyone-old', createdAt: '2026-11-02T00:00:00Z' }),
    doc({ id: 'b', centreId: CENTRE_B }),
    doc({ id: 'a-new', centreId: CENTRE_A, createdAt: '2026-12-05T00:00:00Z' }),
    doc({ id: 'everyone-new', createdAt: '2026-12-06T00:00:00Z' }),
    doc({ id: 'a-off', centreId: CENTRE_A, isActive: false }),
  ];

  it('gives a branch what is for everyone, then its own, newest first in each', () => {
    expect(documentsFor(all, CENTRE_A).map((d) => d.id)).toEqual([
      'everyone-new',
      'everyone-old',
      'a-new',
      'a-old',
    ]);
  });

  it('gives only what is for everyone until a branch is chosen', () => {
    expect(documentsFor(all, null).map((d) => d.id)).toEqual(['everyone-new', 'everyone-old']);
  });

  it('knows whether a branch needs choosing at all', () => {
    expect(hasBranchDocuments(all)).toBe(true);
    expect(hasBranchDocuments(all.filter((d) => d.centreId === null))).toBe(false);
    expect(hasBranchDocuments([doc({ id: 'off', centreId: CENTRE_A, isActive: false })])).toBe(
      false,
    );
  });
});

describe('branchInEffect', () => {
  const centres = [{ id: CENTRE_A }, { id: CENTRE_B }];

  it('is the branch the student chose, while the centre has it', () => {
    expect(branchInEffect(centres, CENTRE_B)).toBe(CENTRE_B);
    expect(branchInEffect([{ id: CENTRE_A }], CENTRE_B)).toBe(CENTRE_A);
  });

  it('is the only branch when there is one, and none until one of several is chosen', () => {
    expect(branchInEffect([{ id: CENTRE_A }], null)).toBe(CENTRE_A);
    expect(branchInEffect(centres, null)).toBeNull();
    expect(branchInEffect(centres, 'a-branch-since-removed')).toBeNull();
    expect(branchInEffect([], CENTRE_A)).toBeNull();
  });
});

describe('shortCentreName', () => {
  it('drops the word every branch ends with', () => {
    expect(shortCentreName('Makhdumpur Centre')).toBe('Makhdumpur');
    expect(shortCentreName('Kespa (Allipur) Centre')).toBe('Kespa (Allipur)');
    expect(shortCentreName('Centre')).toBe('Centre');
  });
});

describe('the document form', () => {
  const filled = {
    ...EMPTY_DOCUMENT_FORM,
    title: '  Time table  ',
    link: `https://docs.google.com/spreadsheets/d/${ID}/edit#gid=0`,
    centreId: CENTRE_A,
  };

  it('writes the kind and id it read from the link, never the link', () => {
    expect(documentFormToRow(documentFormSchema.parse(filled))).toEqual({
      title: 'Time table',
      centre_id: CENTRE_A,
      drive_kind: 'spreadsheet',
      drive_id: ID,
      is_active: true,
    });
  });

  it('says what is wrong with the link', () => {
    const message = (link: string) =>
      documentFormSchema.safeParse({ ...filled, link }).error?.issues[0]?.message;
    expect(message('')).toMatch(/Paste the link/);
    expect(message('https://example.com/a.pdf')).toMatch(/not a Google Drive link/);
    expect(message(`https://drive.google.com/drive/folders/${ID}`)).toMatch(/folder/);
    expect(documentFormSchema.safeParse({ ...filled, title: ' ' }).success).toBe(false);
  });

  it('opens a saved document in the form with a link that saves back the same', () => {
    const saved = doc({ id: 'd1', title: 'Fee chart', centreId: CENTRE_B });
    const form = documentToForm(saved);
    expect(form).toMatchObject({ title: 'Fee chart', centreId: CENTRE_B, isActive: true });
    expect(documentFormToRow(documentFormSchema.parse(form))).toMatchObject({
      drive_kind: 'file',
      drive_id: ID,
    });
  });
});
