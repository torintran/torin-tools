import type { FileContext, FileMode } from '../../shared/file-tool/types.ts';
import { check } from '../../shared/image/fields.ts';
import { InputError, type Field } from '../../shared/quick-tool/types.ts';
import { pdfStem, pdfTypes } from '../../shared/pdf/document.ts';
import { parsePages } from '../../shared/pdf/pages.ts';
import type { Line } from '../../shared/pdf/render.ts';

const pages: Field = { id: 'pages', kind: 'text', label: ['Pages', 'Trang'], placeholder: ['All pages', 'Tất cả'], optional: true };
async function read(file: File, wanted: string, context: FileContext) {
  const { eachPage, pageLines, readPdf } = await import('../../shared/pdf/render.ts'), document = await readPdf(file), indices = parsePages(wanted, document.numPages), result = await eachPage(indices, context, async (index) => ({ page: index + 1, lines: await pageLines(document, index) }));
  if (!result.some(({ lines }) => lines.length)) throw new InputError('There is no text in this PDF. It is probably a scan, and this tool does not recognize letters in pictures.', 'PDF này không có chữ. Có thể đây là bản quét, và công cụ không nhận dạng chữ trong ảnh.');
  return result;
}
/** Headings by letter size, lists by their marks, and lines joined into paragraphs. */
export function toMarkdown(lines: readonly Line[]) {
  const weight = new Map<number, number>();
  for (const { size, text } of lines) { const key = Math.round(size * 2) / 2; weight.set(key, (weight.get(key) ?? 0) + text.length); }
  const body = [...weight].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0, large = [...weight.keys()].filter((size) => size > body * 1.15).sort((a, b) => b - a), result: string[] = [];
  let paragraph = '';
  const flush = () => { if (paragraph) result.push(paragraph); paragraph = ''; };
  for (const { size, text, gap } of lines) {
    const level = large.indexOf(Math.round(size * 2) / 2), item = /^(?:[•●▪◦‣*–-]|(\d+)[.)])\s+(.*)$/.exec(text);
    if (level >= 0 && text.length < 160) { flush(); result.push('#'.repeat(Math.min(6, level + 1)) + ' ' + text); continue; }
    if (item) { flush(); paragraph = (item[1] ? item[1] + '. ' : '- ') + item[2]; continue; }
    if (gap) flush();
    paragraph = /\p{L}-$/u.test(paragraph) && /^\p{Ll}/u.test(text) ? paragraph.slice(0, -1) + text : paragraph ? paragraph + ' ' + text : text;
  }
  flush();
  return result.join('\n\n').replace(/^(- .*|\d+\. .*)\n\n(?=- |\d+\. )/gm, '$1\n');
}
export const modes: readonly FileMode[] = [
  { id: 'pdf-to-text', accept: pdfTypes, fields: [pages, check('marks', ['Show where each page starts', 'Ghi chỗ bắt đầu mỗi trang'])], async run([file], values, context) { return { text: (await read(file, values.pages ?? '', context)).map(({ page, lines }) => (values.marks === '1' ? `--- ${context.t(['Page', 'Trang'])} ${page} ---\n` : '') + lines.map(({ text, gap }) => (gap ? '\n' : '') + text).join('\n')).join('\n\n'), textFile: { name: pdfStem(file) + '.txt', type: 'text/plain' } }; } },
  { id: 'pdf-to-markdown', accept: pdfTypes, fields: [pages], async run([file], values, context) { return { text: toMarkdown((await read(file, values.pages ?? '', context)).flatMap(({ lines }) => lines)), textFile: { name: pdfStem(file) + '.md', type: 'text/markdown' }, note: ['Headings are guessed from letter size. Tables come out as plain lines.', 'Tiêu đề được đoán theo cỡ chữ. Bảng chuyển thành các dòng thường.'] }; } },
  { id: 'pdf-word-counter', accept: pdfTypes, fields: [pages], async run([file], values, context) {
    const { countText } = await import('../word-counter/modes.ts'), found = await read(file, values.pages ?? '', context), per = found.map(({ page, lines }) => [page, countText(lines.map(({ text }) => text).join('\n'), context.locale)] as const), total = (key: 'words' | 'characters') => per.reduce((sum, [, count]) => sum + count[key], 0);
    return { rows: [[['Words', 'Số từ'], context.num(total('words'))], [['Characters', 'Số ký tự'], context.num(total('characters'))], [['Pages', 'Số trang'], context.num(found.length)], [['Words per page', 'Từ mỗi trang'], context.num(total('words') / found.length, 0)]], table: { head: [['Page', 'Trang'], ['Words', 'Số từ'], ['Characters', 'Số ký tự']], rows: per.map(([page, count]) => [String(page), context.num(count.words), context.num(count.characters)]) } };
  } },
  { id: 'compare-pdf', accept: pdfTypes, min: 2, max: 2, ordered: true, hint: ['The old version, then the new one. Only text is compared.', 'Bản cũ, rồi bản mới. Công cụ chỉ so sánh chữ.'], fields: [], async run([before, after], _, context) {
    const { diffLines } = await import('diff'), [a, b] = [await read(before, '', context), await read(after, '', context)].map((pages) => pages.flatMap(({ lines }) => lines.map(({ text }) => text)).join('\n') + '\n'), parts = diffLines(a, b), count = (key: 'added' | 'removed') => parts.reduce((sum, part) => sum + (part[key] ? part.count ?? 0 : 0), 0);
    return { rows: [[['Lines added', 'Dòng thêm'], context.num(count('added'))], [['Lines removed', 'Dòng bỏ'], context.num(count('removed'))]], text: parts.map(({ added, removed, value }) => value.replace(/\n$/, '').split('\n').map((line) => (added ? '+ ' : removed ? '- ' : '  ') + line).join('\n')).join('\n'), textFile: { name: 'changes.txt', type: 'text/plain' } };
  } },
];
