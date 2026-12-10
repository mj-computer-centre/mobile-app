import { describe, expect, it } from 'vitest';

import {
  driveManageUrl,
  drivePreviewUrl,
  isAllowedDocumentRequest,
  needsSignIn,
  parseDriveLink,
  readDriveLink,
  type DriveLink,
} from './drive';

const ID = '1AbCdEfGhIjKlMnOpQrStUvWxYz012345';

describe('readDriveLink', () => {
  it.each([
    [`https://drive.google.com/file/d/${ID}/view?usp=sharing`, 'file'],
    [`https://drive.google.com/file/d/${ID}/view?usp=drive_link`, 'file'],
    [`https://drive.google.com/file/d/${ID}/preview`, 'file'],
    [`https://drive.google.com/file/u/1/d/${ID}/view`, 'file'],
    [`https://drive.google.com/open?id=${ID}`, 'file'],
    [`https://drive.google.com/uc?export=download&id=${ID}`, 'file'],
    [`https://docs.google.com/document/d/${ID}/edit?usp=sharing`, 'document'],
    [`https://docs.google.com/document/u/0/d/${ID}/edit`, 'document'],
    [`https://docs.google.com/spreadsheets/d/${ID}/edit#gid=0`, 'spreadsheet'],
    [`https://docs.google.com/presentation/d/${ID}/edit?slide=id.p`, 'presentation'],
    [`  https://DRIVE.google.com/file/d/${ID}/view  `, 'file'],
  ])('reads %s', (url, kind) => {
    expect(readDriveLink(url)).toEqual({ kind, id: ID });
  });

  it('says what is wrong with a link it cannot use', () => {
    expect(readDriveLink('   ')).toBe('empty');
    expect(readDriveLink('time table')).toBe('not_drive');
    expect(readDriveLink('https://example.com/file/d/' + ID)).toBe('not_drive');
    expect(readDriveLink('https://drive.google.com.evil.example/file/d/' + ID)).toBe('not_drive');
    expect(readDriveLink(`https://evil.example@drive.google.com/file/d/${ID}/view`)).toBe(
      'not_drive',
    );
    expect(readDriveLink(`https://drive.google.com/drive/folders/${ID}?usp=sharing`)).toBe(
      'folder',
    );
    expect(readDriveLink(`https://drive.google.com/drive/u/0/folders/${ID}`)).toBe('folder');
    expect(readDriveLink(`https://docs.google.com/forms/d/${ID}/edit`)).toBe('unsupported');
    expect(readDriveLink('https://docs.google.com/document/d/e/2PACX-1vT_abc/pub')).toBe(
      'unsupported',
    );
    expect(readDriveLink('https://drive.google.com/file/d/short/view')).toBe('not_drive');
    expect(readDriveLink('https://drive.google.com/open?name=x')).toBe('not_drive');
    expect(parseDriveLink('https://drive.google.com/drive/my-drive')).toBeNull();
  });
});

describe('the addresses made from a link', () => {
  it('opens the preview page of each kind', () => {
    expect(drivePreviewUrl({ kind: 'file', id: ID })).toBe(
      `https://drive.google.com/file/d/${ID}/preview`,
    );
    expect(drivePreviewUrl({ kind: 'document', id: ID })).toBe(
      `https://docs.google.com/document/d/${ID}/preview`,
    );
    expect(drivePreviewUrl({ kind: 'spreadsheet', id: ID })).toBe(
      `https://docs.google.com/spreadsheets/d/${ID}/preview`,
    );
    expect(drivePreviewUrl({ kind: 'presentation', id: ID })).toBe(
      `https://docs.google.com/presentation/d/${ID}/preview`,
    );
  });

  it('gives staff the page where sharing is changed, which reads back as the same link', () => {
    for (const kind of ['file', 'document', 'spreadsheet', 'presentation'] as const) {
      expect(parseDriveLink(driveManageUrl({ kind, id: ID }))).toEqual({ kind, id: ID });
    }
  });
});

describe('isAllowedDocumentRequest', () => {
  const file: DriveLink = { kind: 'file', id: ID };
  const doc: DriveLink = { kind: 'document', id: ID };
  const top = (url: string, link = file) =>
    isAllowedDocumentRequest({ url, isTopFrame: true }, link);
  const inner = (url: string) => isAllowedDocumentRequest({ url, isTopFrame: false }, file);

  it('lets the top frame show the preview page only', () => {
    expect(top(`https://drive.google.com/file/d/${ID}/preview`)).toBe(true);
    expect(top(`https://drive.google.com/file/d/${ID}/preview?pli=1`)).toBe(true);
    expect(top(`https://docs.google.com/document/d/${ID}/preview?tab=t.0`, doc)).toBe(true);
    expect(top('about:blank')).toBe(true);
  });

  it('lets a Doc go on to the plain page Google gives a phone, and only a Doc', () => {
    expect(top(`https://docs.google.com/document/d/${ID}/mobilebasic`, doc)).toBe(true);
    expect(top(`https://docs.google.com/document/d/${ID}/mobilebasic?usp=x`, doc)).toBe(true);
    expect(top(`https://drive.google.com/file/d/${ID}/mobilebasic`)).toBe(false);
    expect(
      top(`https://docs.google.com/spreadsheets/d/${ID}/mobilebasic`, {
        kind: 'spreadsheet',
        id: ID,
      }),
    ).toBe(false);
  });

  it('refuses every way out of the preview', () => {
    // The "open in a new window" button: Drive's full page, with its download button.
    expect(top(`https://drive.google.com/file/d/${ID}/view`)).toBe(false);
    expect(top(`https://drive.google.com/file/d/${ID}/edit`)).toBe(false);
    expect(top(`https://drive.google.com/uc?id=${ID}&export=download`)).toBe(false);
    expect(top(`https://docs.google.com/document/d/${ID}/export?format=pdf`, doc)).toBe(false);
    expect(top(`https://docs.google.com/document/d/${ID}/edit`, doc)).toBe(false);
    expect(top(`https://docs.google.com/document/d/${ID}/preview/../export`, doc)).toBe(false);
    // Another document, another site, a sign-in page, another app.
    expect(top(`https://drive.google.com/file/d/${ID.replace('1', '2')}/preview`)).toBe(false);
    expect(top(`https://docs.google.com/document/d/${ID}/preview`)).toBe(false);
    expect(top('https://drive.google.com/drive/my-drive')).toBe(false);
    expect(top('https://accounts.google.com/ServiceLogin?continue=x')).toBe(false);
    expect(top('https://example.com/')).toBe(false);
    expect(top(`http://drive.google.com/file/d/${ID}/preview`)).toBe(false);
    expect(top('intent://drive.google.com/#Intent;scheme=https;end')).toBe(false);
    expect(top('market://details?id=com.google.android.apps.docs')).toBe(false);
  });

  it('treats a request that does not say its frame as the top frame', () => {
    expect(
      isAllowedDocumentRequest({ url: `https://drive.google.com/file/d/${ID}/view` }, file),
    ).toBe(false);
    expect(
      isAllowedDocumentRequest({ url: `https://drive.google.com/file/d/${ID}/preview` }, file),
    ).toBe(true);
  });

  it('lets inner frames load what the preview is made of, never the file itself', () => {
    expect(inner('https://drive.google.com/drivesharing/clientmodel?id=x')).toBe(true);
    expect(inner('https://lh3.googleusercontent.com/abc')).toBe(true);
    expect(inner('https://youtube.googleapis.com/embed/?docid=x')).toBe(true);
    expect(inner('about:blank')).toBe(true);
    expect(inner(`https://drive.google.com/uc?id=${ID}&export=download`)).toBe(false);
    expect(inner(`https://drive.usercontent.google.com/download?id=${ID}`)).toBe(false);
    expect(inner(`https://docs.google.com/document/d/${ID}/export?format=pdf`)).toBe(false);
    expect(inner(`https://docs.google.com/document/d/${ID}/e%78port?format=pdf`)).toBe(false);
    expect(inner(`https://drive.google.com/u%63?id=${ID}&e%78port=download`)).toBe(false);
    expect(inner(`https://docs.google.com/document/d/${ID}/export;x`)).toBe(false);
    expect(inner(`https://docs.google.com/spreadsheets/d/${ID}/pub?output=csv`)).toBe(false);
    expect(inner('https://drive.google.com/x%ZZ')).toBe(false);
    expect(inner('https://example.com/frame')).toBe(false);
    expect(inner('https://notgoogle.com.evil.example/')).toBe(false);
    expect(inner('http://drive.google.com/x')).toBe(false);
  });

  it('does not understand an address a browser could read differently', () => {
    // A browser takes what follows "@" as the host, and treats a backslash as a slash.
    expect(top(`https://drive.google.com@evil.example/file/d/${ID}/preview`)).toBe(false);
    expect(top(`https://evil.example\\@drive.google.com/file/d/${ID}/preview`)).toBe(false);
    expect(top(`https://drive.google.com:8443/file/d/${ID}/preview`)).toBe(false);
    expect(top(`https://drive.google.com/file/d/${ID}/preview\\..\\view`)).toBe(false);
    expect(top(`https://drive.google.com/file/d/${ID}/pre\tview`)).toBe(false);
    expect(inner('https://evil.example\\.google.com/x')).toBe(false);
    expect(inner('https://evil.example@google.com/x')).toBe(false);
    expect(inner('https://google.com.evil.example/x')).toBe(false);
    expect(top('javascript:alert(1)')).toBe(false);
    expect(top('data:text/html,<p>x</p>')).toBe(false);
    expect(top('blob:https://drive.google.com/abc')).toBe(false);
    expect(top('file:///sdcard/Download/x.pdf')).toBe(false);
    expect(inner('blob:https://drive.google.com/abc')).toBe(false);
  });

  it('knows a sign-in page, which a file not shared with everyone leads to', () => {
    expect(needsSignIn('https://accounts.google.com/v3/signin/identifier?continue=x')).toBe(true);
    expect(needsSignIn(`https://drive.google.com/file/d/${ID}/preview`)).toBe(false);
  });
});
