import type { Field, Mode } from '../../shared/quick-tool/types.ts';

const patterns = {
  emails: /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?(?:\.[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?)+/gu,
  urls: /\b(?:https?:\/\/|www\.)[^\s<>"'`{}|\\^]+/giu,
  phones: /(?<![\p{L}\p{N}.,])\+?(?:\(\d{1,4}\)|\d)(?:[ .\-]?(?:\(\d{1,4}\)|\d)){6,16}(?![\p{L}\p{N}])/gu,
  numbers: /(?<![\p{L}\p{N}.])[-+]?\d+(?:[.,]\d+)*(?:e[-+]?\d+)?(?![\p{L}])/giu,
  hashtags: /(?<![\p{L}\p{N}_&/])#[\p{L}\p{N}_]*\p{L}[\p{L}\p{N}_]*/gu,
  mentions: /(?<![\p{L}\p{N}_.@/])@[\p{L}\p{N}_](?:[\p{L}\p{N}_.]*[\p{L}\p{N}_])?/gu,
} as const;
export type ExtractKind = keyof typeof patterns;

export function extract(text: string, kind: ExtractKind): string[] {
  const found = text.normalize('NFC').match(patterns[kind]) ?? [];
  if (kind === 'phones') return found.filter((item) => { const digits = item.replace(/\D/g, '').length; return digits >= 7 && digits <= 15 && !/^\d{4}[-.]\d{2}[-.]\d{2}$/.test(item); });
  if (kind !== 'urls') return [...found];
  // Punctuation that ends a sentence is not part of the link; a closing bracket is, when it was opened inside.
  return found.map((url) => {
    let end = url;
    for (;;) {
      const next = end.replace(/[.,;:!?…]+$/u, '');
      const trimmed = /[)\]]$/.test(next) && (next.match(/[([]/g)?.length ?? 0) < (next.match(/[)\]]/g)?.length ?? 0) ? next.slice(0, -1) : next;
      if (trimmed === end) return end;
      end = trimmed;
    }
  });
}

const text: Field = { id: 'text', kind: 'area', label: ['Input', 'Đầu vào'], placeholder: ['Paste text to search…', 'Dán văn bản cần tìm…'],
  example: 'Contact ana@example.com or +1 555 010 9999.\nDocs: https://example.com/guide (v2.5) #launch by @torin' };
const common: Field[] = [
  { id: 'unique', kind: 'check', label: ['Remove duplicates', 'Bỏ kết quả trùng'], initial: '1' },
  { id: 'sort', kind: 'check', label: ['Sort A–Z', 'Sắp xếp A–Z'] },
];
const kinds = [
  ['emails', 'extract-emails', ['Email addresses', 'Địa chỉ email']], ['urls', 'extract-urls', ['Links', 'Liên kết']],
  ['phones', 'extract-phone-numbers', ['Phone numbers', 'Số điện thoại']], ['numbers', 'extract-numbers', ['Numbers', 'Số']],
  ['hashtags', 'extract-hashtags', ['Hashtags', 'Hashtag']], ['mentions', 'extract-mentions', ['Mentions', 'Lượt nhắc (@)']],
] as const;

function run(kind: ExtractKind, values: Readonly<Record<string, string>>) {
  let items = extract(values.text, kind);
  if (values.unique === '1') items = [...new Set(items)];
  if (values.sort === '1') items.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return { text: items.join('\n'), note: [`${items.length} found.`, `Tìm thấy ${items.length} kết quả.`] as const };
}

export const modes: readonly Mode[] = [
  { id: 'text-extractor', fields: [{ id: 'kind', kind: 'select', label: ['Find', 'Tìm'], options: kinds.map(([kind, , label]) => [kind, label] as const) }, text, ...common],
    run: (values) => run(values.kind as ExtractKind, values) },
  ...kinds.map(([kind, id]): Mode => ({ id, fields: [text, ...common], run: (values) => run(kind, values) })),
];
