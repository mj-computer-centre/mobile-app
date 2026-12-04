import { strFromU8, unzipSync } from 'fflate';

import { AppError } from '../errors';

/**
 * The text of a Word file (.docx), one line per paragraph, ready for parseQuestionsText.
 *
 * A .docx is a zip of XML files; the words are in word/document.xml. Numbers and letters that
 * Word adds by itself (a numbered list: "1.", "A)") are not in the text but in the paragraph's
 * list settings, so they are put back from word/numbering.xml: a teacher who used Word's
 * numbering button gets the same lines as one who typed "1." by hand.
 *
 * Plain string work, no DOM: it runs the same in the app, on the website and in tests.
 */
export function docxToText(bytes: Uint8Array): string {
  // An old Word file (.doc) is not a zip; it starts with the compound-file signature.
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) {
    throw new AppError('word_file_old_format');
  }
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: (file) => file.name === 'word/document.xml' || file.name === 'word/numbering.xml',
    });
  } catch (error) {
    throw new AppError('word_file_unreadable', { cause: error });
  }
  const document = files['word/document.xml'];
  if (!document) throw new AppError('word_file_unreadable');
  const numbering = files['word/numbering.xml'];
  return documentText(strFromU8(document), numbering ? strFromU8(numbering) : '');
}

// Paragraphs and lists ---------------------------------------------------------------------

/** The text of word/document.xml, with list numbers from word/numbering.xml put back. */
export function documentText(documentXml: string, numberingXml = ''): string {
  const lists = readNumbering(numberingXml);
  // Counters per list (numId), one per level; a level counting up restarts the deeper ones.
  const counters = new Map<string, number[]>();
  const lines: string[] = [];

  const body = /<w:body\b[^>]*>([\s\S]*)<\/w:body>/.exec(documentXml)?.[1] ?? documentXml;
  for (const match of body.matchAll(/<w:p\b[^>]*\/>|<w:p\b[^>]*>[\s\S]*?<\/w:p>/g)) {
    const paragraph = match[0];
    const text = paragraphText(paragraph);
    const prefix = listPrefix(paragraph, lists, counters);
    const line = prefix && text ? `${prefix} ${text}` : prefix || text;
    lines.push(...line.split('\n').map((part) => part.trimEnd()));
  }
  return lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function paragraphText(paragraph: string): string {
  let text = '';
  // Words (w:t), tabs and line breaks, in order. Deleted words (w:delText) and field codes
  // (w:instrText) are left out by not being matched.
  const parts = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:(tab|br|cr)(?:\s[^>]*)?\/>/g;
  for (const part of paragraph.matchAll(parts)) {
    if (part[1] !== undefined) text += decodeXml(part[1]);
    else text += part[2] === 'tab' ? '\t' : '\n';
  }
  // Some programs (Pages, Google Docs, macOS) save a list's number as typed text and a tab:
  // "1⇥Full form of RAM?", "A⇥Random Access Memory". Written as "1." and "A)" so the question
  // reader knows them.
  const marker = TYPED_MARKER.exec(text);
  if (marker?.[1] && marker[2]) {
    text = `${marker[1]}${/\d/.test(marker[1]) ? '.' : ')'} ${marker[2]}`;
  }
  return text.replace(/[\t \u00a0]+/g, ' ').trim();
}

const TYPED_MARKER = /^[\t \u00a0]*(\d{1,3}|[a-f]|[कखगघङच])[.)]?\t[\t \u00a0]*(\S[\s\S]*)$/i;

interface Level {
  start: number;
  format: string;
  text: string;
}

interface Lists {
  /** numId → abstractNumId */
  instances: Map<string, string>;
  /** abstractNumId → its levels */
  levels: Map<string, Map<number, Level>>;
  /** numId → level → a start number that overrides the list's own */
  starts: Map<string, Map<number, number>>;
}

function attribute(xml: string, element: string, name = 'w:val'): string | undefined {
  return new RegExp(`<${element}\\b[^>]*\\b${name}="([^"]*)"`).exec(xml)?.[1];
}

function readNumbering(xml: string): Lists {
  const lists: Lists = { instances: new Map(), levels: new Map(), starts: new Map() };
  for (const abstract of xml.matchAll(
    /<w:abstractNum\b[^>]*w:abstractNumId="([^"]+)"[^>]*>([\s\S]*?)<\/w:abstractNum>/g,
  )) {
    const levels = new Map<number, Level>();
    for (const level of (abstract[2] ?? '').matchAll(
      /<w:lvl\b[^>]*w:ilvl="(\d+)"[^>]*>([\s\S]*?)<\/w:lvl>/g,
    )) {
      const inner = level[2] ?? '';
      levels.set(Number(level[1]), {
        start: Number(attribute(inner, 'w:start') ?? 1),
        format: attribute(inner, 'w:numFmt') ?? 'decimal',
        text: attribute(inner, 'w:lvlText') ?? '',
      });
    }
    lists.levels.set(abstract[1] ?? '', levels);
  }
  for (const num of xml.matchAll(/<w:num\b[^>]*w:numId="([^"]+)"[^>]*>([\s\S]*?)<\/w:num>/g)) {
    const numId = num[1] ?? '';
    const inner = num[2] ?? '';
    const abstractId = attribute(inner, 'w:abstractNumId');
    if (abstractId !== undefined) lists.instances.set(numId, abstractId);
    const starts = new Map<number, number>();
    for (const override of inner.matchAll(
      /<w:lvlOverride\b[^>]*w:ilvl="(\d+)"[^>]*>([\s\S]*?)<\/w:lvlOverride>/g,
    )) {
      const start = attribute(override[2] ?? '', 'w:startOverride');
      if (start !== undefined) starts.set(Number(override[1]), Number(start));
    }
    lists.starts.set(numId, starts);
  }
  return lists;
}

/** "1.", "B)", "ग)": the number Word shows before a list paragraph; '' for others and bullets. */
function listPrefix(paragraph: string, lists: Lists, counters: Map<string, number[]>): string {
  const numPr = /<w:numPr>([\s\S]*?)<\/w:numPr>/.exec(paragraph)?.[1];
  if (!numPr) return '';
  const numId = attribute(numPr, 'w:numId');
  // numId 0 means "not in a list" (numbering switched off for this paragraph).
  if (!numId || numId === '0') return '';
  const level = Number(attribute(numPr, 'w:ilvl') ?? 0);
  const levels = lists.levels.get(lists.instances.get(numId) ?? '');
  const startOf = (at: number) => lists.starts.get(numId)?.get(at) ?? levels?.get(at)?.start ?? 1;

  const current = counters.get(numId) ?? [];
  const next = current.slice(0, level + 1);
  for (let at = 0; at < level; at += 1) next[at] ??= startOf(at);
  next[level] = (current[level] ?? startOf(level) - 1) + 1;
  counters.set(numId, next);

  const own = levels?.get(level);
  if (!own) return `${next[level]}.`;
  if (own.format === 'bullet' || own.format === 'none') return '';
  return own.text.replace(/%(\d)/g, (_, digit: string) => {
    const at = Number(digit) - 1;
    return formatNumber(next[at] ?? startOf(at), levels?.get(at)?.format ?? 'decimal');
  });
}

const HINDI_CONSONANTS = 'कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह';
const HINDI_VOWELS = ['अ', 'आ', 'इ', 'ई', 'उ', 'ऊ', 'ऋ', 'ए', 'ऐ', 'ओ', 'औ'];

function formatNumber(n: number, format: string): string {
  switch (format) {
    case 'upperLetter':
      return letters(n).toUpperCase();
    case 'lowerLetter':
      return letters(n);
    case 'upperRoman':
      return roman(n);
    case 'lowerRoman':
      return roman(n).toLowerCase();
    case 'decimalZero':
      return String(n).padStart(2, '0');
    case 'hindiConsonants':
      return HINDI_CONSONANTS[(n - 1) % HINDI_CONSONANTS.length] ?? String(n);
    case 'hindiVowels':
      return HINDI_VOWELS[(n - 1) % HINDI_VOWELS.length] ?? String(n);
    case 'hindiNumbers':
      // Written as ordinary digits, which the question reader understands.
      return String(n);
    default:
      return String(n);
  }
}

/** 1 → a, 26 → z, 27 → aa (Word repeats the letter). */
function letters(n: number): string {
  const letter = String.fromCharCode(97 + ((n - 1) % 26));
  return letter.repeat(Math.floor((n - 1) / 26) + 1);
}

function roman(n: number): string {
  const table: [number, string][] = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rest = n;
  let out = '';
  for (const [value, numeral] of table) {
    while (rest >= value) {
      out += numeral;
      rest -= value;
    }
  }
  return out;
}

function decodeXml(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|lt|gt|amp|quot|apos);/gi, (whole, entity: string) => {
    const lower = entity.toLowerCase();
    if (lower === 'lt') return '<';
    if (lower === 'gt') return '>';
    if (lower === 'amp') return '&';
    if (lower === 'quot') return '"';
    if (lower === 'apos') return "'";
    const code = lower.startsWith('#x')
      ? parseInt(lower.slice(2), 16)
      : parseInt(lower.slice(1), 10);
    return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
  });
}
