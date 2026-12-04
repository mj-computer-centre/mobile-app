import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import { AppError } from '../errors';
import { docxToText, documentText } from './docx-text';
import { parseQuestionsText } from './import-questions';

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';

/** A paragraph; `list` puts it in Word's numbered list `numId` at level `level`. */
function p(text: string, list?: { numId: number; level: number }): string {
  const numPr = list
    ? `<w:pPr><w:numPr><w:ilvl w:val="${list.level}"/><w:numId w:val="${list.numId}"/></w:numPr></w:pPr>`
    : '';
  // Split into two runs, as Word often does mid-sentence.
  const half = Math.floor(text.length / 2);
  return `<w:p>${numPr}<w:r><w:t xml:space="preserve">${text.slice(0, half)}</w:t></w:r><w:r><w:t>${text.slice(half)}</w:t></w:r></w:p>`;
}

const doc = (...paragraphs: string[]) =>
  `<?xml version="1.0"?><w:document ${W}><w:body>${paragraphs.join('')}<w:sectPr/></w:body></w:document>`;

/** Numbering: list 1 counts questions "1." with options "A)" one level in. */
const NUMBERING = `<w:numbering ${W}>
  <w:abstractNum w:abstractNumId="0">
    <w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/></w:lvl>
    <w:lvl w:ilvl="1"><w:start w:val="1"/><w:numFmt w:val="upperLetter"/><w:lvlText w:val="%2)"/></w:lvl>
  </w:abstractNum>
  <w:abstractNum w:abstractNumId="1">
    <w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="hindiConsonants"/><w:lvlText w:val="%1)"/></w:lvl>
  </w:abstractNum>
  <w:abstractNum w:abstractNumId="2">
    <w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/></w:lvl>
  </w:abstractNum>
  <w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>
  <w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>
  <w:num w:numId="3"><w:abstractNumId w:val="2"/></w:num>
</w:numbering>`;

function docx(documentXml: string, numberingXml?: string): Uint8Array {
  return zipSync({
    '[Content_Types].xml': strToU8('<Types/>'),
    'word/document.xml': strToU8(documentXml),
    ...(numberingXml ? { 'word/numbering.xml': strToU8(numberingXml) } : {}),
  });
}

describe('docxToText', () => {
  it('reads typed questions, one line per paragraph, joining Word’s runs', () => {
    const text = docxToText(
      docx(
        doc(
          p('1. Full form of CPU?'),
          p('A) Central Program Unit'),
          p('B) Central Processing Unit *'),
          p('Explanation: CPU means Central Processing Unit.'),
          '<w:p/>',
          p('2. Shortcut for copy?'),
          p('A) Ctrl+C'),
          p('B) Ctrl+V'),
          p('Answer: A'),
        ),
      ),
    );
    expect(text.split('\n')).toEqual([
      '1. Full form of CPU?',
      'A) Central Program Unit',
      'B) Central Processing Unit *',
      'Explanation: CPU means Central Processing Unit.',
      '',
      '2. Shortcut for copy?',
      'A) Ctrl+C',
      'B) Ctrl+V',
      'Answer: A',
    ]);
    const { questions, problems } = parseQuestionsText(text);
    expect(problems).toEqual([]);
    expect(questions.map((q) => q.correctOption)).toEqual([1, 0]);
    expect(questions[0]?.explanation).toBe('CPU means Central Processing Unit.');
  });

  it('puts back numbers and letters made by Word’s numbering button', () => {
    const text = docxToText(
      docx(
        doc(
          p('Full form of RAM?', { numId: 1, level: 0 }),
          p('Random Access Memory *', { numId: 1, level: 1 }),
          p('Read Access Memory', { numId: 1, level: 1 }),
          p('Which is an input device?', { numId: 1, level: 0 }),
          p('Monitor', { numId: 1, level: 1 }),
          p('Keyboard *', { numId: 1, level: 1 }),
        ),
        NUMBERING,
      ),
    );
    expect(text.split('\n')).toEqual([
      '1. Full form of RAM?',
      'A) Random Access Memory *',
      'B) Read Access Memory',
      '2. Which is an input device?',
      'A) Monitor',
      'B) Keyboard *',
    ]);
    expect(parseQuestionsText(text).questions).toHaveLength(2);
  });

  it('writes Hindi letters for Hindi numbering, and nothing for bullets', () => {
    const text = docxToText(
      docx(
        doc(
          p('Option one', { numId: 2, level: 0 }),
          p('Option two', { numId: 2, level: 0 }),
          p('A note', { numId: 3, level: 0 }),
        ),
        NUMBERING,
      ),
    );
    expect(text.split('\n')).toEqual(['क) Option one', 'ख) Option two', 'A note']);
  });

  it('decodes XML characters, and keeps tabs and line breaks', () => {
    expect(
      documentText(
        doc(
          '<w:p><w:r><w:t>Is 2 &lt; 3 &amp; 5 &gt; 4?</w:t><w:tab/><w:t>Yes</w:t><w:br/><w:t>Next line</w:t></w:r></w:p>',
        ),
      ),
    ).toBe('Is 2 < 3 & 5 > 4? Yes\nNext line');
  });

  it('reads list numbers that were saved as typed text and a tab', () => {
    const run = (...parts: string[]) =>
      `<w:p><w:r>${parts.map((part) => (part === '\t' ? '<w:tab/>' : `<w:t xml:space="preserve">${part}</w:t>`)).join('')}</w:r></w:p>`;
    expect(
      documentText(
        doc(
          run('\t', '1', '\t', 'Full form of RAM?'),
          run('\t', 'A', '\t', 'Random Access Memory *'),
          run('\t', 'B', '\t', 'Read Access Memory'),
          run('Answer', '\t', 'is A'),
        ),
      ).split('\n'),
    ).toEqual([
      '1. Full form of RAM?',
      'A) Random Access Memory *',
      'B) Read Access Memory',
      'Answer is A',
    ]);
  });

  it('leaves out text deleted with track changes', () => {
    expect(
      documentText(
        doc(
          '<w:p><w:r><w:t>Kept</w:t></w:r><w:del><w:r><w:delText> removed</w:delText></w:r></w:del></w:p>',
        ),
      ),
    ).toBe('Kept');
  });

  it('explains an old .doc file and a file that is not Word at all', () => {
    const oldDoc = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    expect(() => docxToText(oldDoc)).toThrow(AppError);
    expect(() => docxToText(oldDoc)).toThrow(/Save As/);
    expect(() => docxToText(strToU8('just some text'))).toThrow(/could not be read/);
    expect(() => docxToText(zipSync({ 'other.txt': strToU8('x') }))).toThrow(/could not be read/);
  });
});
