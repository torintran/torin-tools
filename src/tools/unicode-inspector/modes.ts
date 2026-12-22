import type { Field, Mode } from '../../shared/quick-tool/types.ts';

const names: Record<number, readonly [string, string]> = {
  0x09: ['Tab', 'Tab'], 0x0a: ['Line feed', 'Xuống dòng (LF)'], 0x0d: ['Carriage return', 'Về đầu dòng (CR)'], 0x20: ['Space', 'Dấu cách'], 0xa0: ['No-break space', 'Dấu cách không ngắt'],
  0xad: ['Soft hyphen', 'Gạch nối mềm'], 0x2002: ['En space', 'Dấu cách en'], 0x2003: ['Em space', 'Dấu cách em'], 0x2009: ['Thin space', 'Dấu cách mảnh'], 0x200a: ['Hair space', 'Dấu cách rất mảnh'],
  0x200b: ['Zero-width space', 'Dấu cách rộng 0'], 0x200c: ['Zero-width non-joiner', 'Ngắt nối rộng 0'], 0x200d: ['Zero-width joiner', 'Nối rộng 0'], 0x200e: ['Left-to-right mark', 'Dấu trái sang phải'],
  0x200f: ['Right-to-left mark', 'Dấu phải sang trái'], 0x2028: ['Line separator', 'Ngắt dòng Unicode'], 0x2029: ['Paragraph separator', 'Ngắt đoạn Unicode'], 0x202a: ['Left-to-right embedding', 'Nhúng trái sang phải'],
  0x202b: ['Right-to-left embedding', 'Nhúng phải sang trái'], 0x202c: ['Pop directional formatting', 'Kết thúc hướng chữ'], 0x202d: ['Left-to-right override', 'Ép trái sang phải'], 0x202e: ['Right-to-left override', 'Ép phải sang trái'],
  0x202f: ['Narrow no-break space', 'Dấu cách hẹp không ngắt'], 0x2060: ['Word joiner', 'Nối từ'], 0x2066: ['Left-to-right isolate', 'Cô lập trái sang phải'], 0x2067: ['Right-to-left isolate', 'Cô lập phải sang trái'],
  0x2068: ['First strong isolate', 'Cô lập theo ký tự đầu'], 0x2069: ['Pop directional isolate', 'Kết thúc cô lập'], 0x3000: ['Ideographic space', 'Dấu cách toàn khổ'], 0xfeff: ['Byte order mark', 'Dấu thứ tự byte (BOM)'],
};
const categories: readonly (readonly [RegExp, readonly [string, string]])[] = [
  [/\p{Lu}/u, ['Uppercase letter', 'Chữ hoa']], [/\p{Ll}/u, ['Lowercase letter', 'Chữ thường']], [/\p{L}/u, ['Letter', 'Chữ']], [/\p{M}/u, ['Combining mark', 'Dấu kết hợp']], [/\p{N}/u, ['Number', 'Số']],
  [/\p{Emoji_Presentation}/u, ['Emoji', 'Emoji']], [/\p{P}/u, ['Punctuation', 'Dấu câu']], [/\p{S}/u, ['Symbol', 'Ký hiệu']], [/\p{Z}/u, ['Space', 'Khoảng trắng']], [/\p{Cn}/u, ['Unassigned', 'Chưa gán']],
];
const hex = (value: number, width: number) => value.toString(16).toUpperCase().padStart(width, '0');
/** Whether a character is invisible or easily mistaken for a plain space. */
export const isHidden = (char: string) => /[\p{Cc}\p{Cf}\p{Z}\u115F\u1160\u3164\uFFA0]/u.test(char) && char !== ' ' && char !== '\n';
const describe = (char: string) => names[char.codePointAt(0)!] ?? categories.find(([pattern]) => pattern.test(char))?.[1] ?? ['Control', 'Ký tự điều khiển'] as const;

export function inspect(text: string) {
  return Array.from(text, (char) => ({
    char, codePoint: 'U+' + hex(char.codePointAt(0)!, 4), utf8: Array.from(new TextEncoder().encode(char), (byte) => hex(byte, 2)).join(' '),
    utf16: Array.from({ length: char.length }, (_, index) => hex(char.charCodeAt(index), 4)).join(' '), kind: describe(char),
  }));
}

/** Spaces and invisible characters as visible marks. */
export const reveal = (text: string) => Array.from(text, (char) => char === ' ' ? '·' : char === '\t' ? '→\t' : char === '\n' ? '¶\n' : char === '\r' ? '␍' : isHidden(char) ? '[U+' + hex(char.codePointAt(0)!, 4) + ']' : char).join('');

const text: Field = { id: 'text', kind: 'area', label: ['Input', 'Đầu vào'], placeholder: ['Paste text…', 'Dán văn bản…'], example: 'Tiếng\u00a0Việt\t🐉\u200b end' };

export const modes: readonly Mode[] = [
  { id: 'unicode-inspector', textless: true, fields: [text], run: (values, { t }) => ({ table: {
    head: [['Character', 'Ký tự'], ['Code point', 'Mã'], 'UTF-8', 'UTF-16', ['Type', 'Loại']],
    rows: inspect(values.text).map(({ char, codePoint, utf8, utf16, kind }) => [isHidden(char) || /\s/.test(char) ? '␣' : /\p{M}/u.test(char) ? '◌' + char : char, codePoint, utf8, utf16, t(kind)]),
  } }) },
  { id: 'whitespace-visualizer', fields: [text], run: (values, { t }) => {
    const counts = new Map<string, number>();
    for (const char of values.text) if (isHidden(char)) counts.set(char, (counts.get(char) ?? 0) + 1);
    const list = [...counts].map(([char, count]) => `${t(describe(char))} (U+${hex(char.codePointAt(0)!, 4)}) × ${count}`).join(', ');
    return { text: reveal(values.text), note: list ? [`Hidden or unusual characters: ${list}`, `Ký tự ẩn hoặc bất thường: ${list}`] : ['No hidden characters found.', 'Không có ký tự ẩn.'] };
  } },
];
