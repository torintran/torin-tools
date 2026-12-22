import type { Context, Field, Mode, Row } from '../../shared/quick-tool/types.ts';

const text: Field = { id: 'text', kind: 'area', optional: true, label: ['Input', 'Đầu vào'], placeholder: ['Type or paste text…', 'Gõ hoặc dán văn bản…'],
  example: ['The quick brown fox jumps over the lazy dog. The quick brown fox is is back!\n\nA new paragraph starts here.', 'Trăm năm trong cõi người ta. Trăm năm trong cõi là là một đời.\n\nĐoạn mới bắt đầu ở đây.'] };

const segments = (value: string, locale: string, granularity: 'word' | 'sentence' | 'grapheme') => [...new Intl.Segmenter(locale, { granularity }).segment(value)];

/**
 * Words are runs of letters and digits, with apostrophes and hyphens inside; scripts without spaces
 * (Chinese, Japanese, Thai…) are split by the browser's dictionary.
 */
export function words(value: string, locale = 'en'): string[] {
  return (value.match(/[\p{L}\p{M}\p{N}]+(?:['’\-.,][\p{L}\p{M}\p{N}]+)*/gu) ?? []).flatMap((word) =>
    /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Khmer}\p{Script=Lao}]/u.test(word)
      ? segments(word, locale, 'word').filter(({ isWordLike }) => isWordLike).map(({ segment }) => segment) : [word]);
}

export function countText(value: string, locale = 'en') {
  const graphemes = segments(value, locale, 'grapheme').map(({ segment }) => segment);
  const lines = value ? value.split(/\r\n|\r|\n/) : [];
  const list = words(value, locale);
  return {
    words: list.length,
    characters: graphemes.length,
    charactersNoSpaces: graphemes.filter((item) => item.trim()).length,
    bytes: new TextEncoder().encode(value).length,
    sentences: segments(value, locale, 'sentence').filter(({ segment }) => /[\p{L}\p{N}]/u.test(segment)).length,
    paragraphs: value.split(/(?:\r\n|\r|\n)[^\S\r\n]*(?:\r\n|\r|\n)/).filter((part) => part.trim()).length,
    lines: lines.length,
    blankLines: lines.filter((line) => !line.trim()).length,
    longestLine: lines.reduce((longest, line) => Math.max(longest, Array.from(line).length), 0),
    unique: new Set(list.map((word) => word.toLowerCase())).size,
  };
}

function duration(minutes: number, { t }: Context) {
  const seconds = Math.ceil(minutes * 60 - 1e-9);
  const parts = [[Math.floor(seconds / 3600), ['h', 'giờ']], [Math.floor(seconds / 60) % 60, ['min', 'phút']], [seconds % 60, ['s', 'giây']]] as const;
  return parts.filter(([amount]) => amount).map(([amount, unit]) => amount + ' ' + t(unit)).join(' ') || '0 ' + t(['s', 'giây']);
}

/** Phrases of `size` words that appear at least twice, most frequent first. Phrases do not cross line breaks or sentence ends. */
export function repeatedPhrases(value: string, size: number, locale = 'en') {
  const counts = new Map<string, number>();
  for (const part of value.split(/[.!?;:…\r\n]+(?:\s|$)|[\r\n]+/)) {
    const list = words(part, locale).map((word) => word.toLowerCase());
    for (let index = 0; index + size <= list.length; index++) {
      const phrase = list.slice(index, index + size).join(' ');
      counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
    }
  }
  return [...counts].filter(([, count]) => count > 1).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

type Counts = ReturnType<typeof countText>;
const labels: Record<keyof Counts, readonly [string, string]> = {
  words: ['Words', 'Từ'], characters: ['Characters', 'Ký tự'], charactersNoSpaces: ['Characters without spaces', 'Ký tự không tính khoảng trắng'],
  bytes: ['UTF-8 bytes', 'Byte UTF-8'], sentences: ['Sentences', 'Câu'], paragraphs: ['Paragraphs', 'Đoạn'], lines: ['Lines', 'Dòng'],
  blankLines: ['Blank lines', 'Dòng trống'], longestLine: ['Longest line (characters)', 'Dòng dài nhất (ký tự)'], unique: ['Unique words', 'Từ khác nhau'],
};
const counter = (id: string, ...keys: (keyof Counts)[]): Mode => ({ id, textless: true, fields: [text], run: (values, context) => {
  const counts = countText(values.text, context.locale);
  return { rows: keys.map((key): Row => [labels[key], context.num(counts[key])]) };
} });

export const modes: readonly Mode[] = [
  { ...counter('word-counter'), run: (values, context) => {
    const counts = countText(values.text, context.locale);
    const keys = ['words', 'characters', 'charactersNoSpaces', 'sentences', 'paragraphs', 'lines', 'unique'] as const;
    return { rows: [...keys.map((key): Row => [labels[key], context.num(counts[key])]), [['Reading time', 'Thời gian đọc'], duration(counts.words / 238, context)]] };
  } },
  counter('character-counter', 'characters', 'charactersNoSpaces', 'bytes', 'words', 'lines'),
  counter('line-counter', 'lines', 'blankLines', 'longestLine'),
  { ...counter('sentence-counter'), run: (values, context) => {
    const counts = countText(values.text, context.locale);
    return { rows: [[labels.sentences, context.num(counts.sentences)], [labels.words, context.num(counts.words)],
      [['Average words per sentence', 'Số từ trung bình mỗi câu'], context.num(counts.sentences ? counts.words / counts.sentences : 0, 1)]] };
  } },
  { ...counter('paragraph-counter'), run: (values, context) => {
    const counts = countText(values.text, context.locale);
    return { rows: [[labels.paragraphs, context.num(counts.paragraphs)], [labels.words, context.num(counts.words)],
      [['Average words per paragraph', 'Số từ trung bình mỗi đoạn'], context.num(counts.paragraphs ? counts.words / counts.paragraphs : 0, 1)]] };
  } },
  { id: 'reading-time-calculator', textless: true, fields: [text,
    { id: 'reading', kind: 'number', label: ['Reading speed', 'Tốc độ đọc'], unit: ['words/min', 'từ/phút'], initial: '238', min: 1, max: 5000 },
    { id: 'speaking', kind: 'number', label: ['Speaking speed', 'Tốc độ nói'], unit: ['words/min', 'từ/phút'], initial: '150', min: 1, max: 5000 }],
  run: (values, context) => {
    const count = words(values.text, context.locale).length;
    return { rows: [[['Reading time', 'Thời gian đọc'], duration(count / Number(values.reading), context)],
      [['Speaking time', 'Thời gian nói'], duration(count / Number(values.speaking), context)], [labels.words, context.num(count)]] };
  } },
  { id: 'duplicate-word-finder', textless: true, fields: [text], run: (values, context) => {
    if (!values.text) return undefined;
    const doubles = [...values.text.matchAll(/(?<![\p{L}\p{N}])(\p{L}[\p{L}\p{M}]*)\s+\1(?![\p{L}\p{M}\p{N}])/giu)].map(([match]) => match.replace(/\s+/g, ' '));
    return { table: { head: [['Word', 'Từ'], ['Count', 'Số lần']], rows: repeatedPhrases(values.text, 1, context.locale).map(([word, count]) => [word, context.num(count)]) },
      note: doubles.length ? [`Doubled words: ${[...new Set(doubles)].join(', ')}`, `Từ bị lặp liền nhau: ${[...new Set(doubles)].join(', ')}`] : undefined };
  } },
  { id: 'repeated-phrase-finder', textless: true, fields: [text, { id: 'size', kind: 'select', label: ['Phrase length', 'Độ dài cụm từ'], options: [2, 3, 4, 5].map((size) => [String(size), [size + ' words', size + ' từ']] as const) }],
    run: (values, context) => values.text ? { table: { head: [['Phrase', 'Cụm từ'], ['Count', 'Số lần']], rows: repeatedPhrases(values.text, Number(values.size), context.locale).map(([phrase, count]) => [phrase, context.num(count)]) } } : undefined },
];
