import type { FileMode } from '../../shared/file-tool/types.ts';
import { check, color, number, paint, range, select, text } from '../../shared/image/fields.ts';
import { each } from '../../shared/image/files.ts';
import type { Field, L } from '../../shared/quick-tool/types.ts';
import { makeStamp, openPdf, pdfFile, pdfStem, pdfTypes, visible } from '../../shared/pdf/document.ts';
import { parsePages } from '../../shared/pdf/pages.ts';

const pages: Field = { id: 'pages', kind: 'text', label: ['Pages', 'Trang'], placeholder: ['All pages', 'Tất cả'], optional: true };
const spots = [['bc', ['Bottom center', 'Dưới giữa']], ['br', ['Bottom right', 'Dưới phải']], ['bl', ['Bottom left', 'Dưới trái']], ['tc', ['Top center', 'Trên giữa']], ['tr', ['Top right', 'Trên phải']], ['tl', ['Top left', 'Trên trái']]] as const satisfies readonly (readonly [string, L])[];
const place = select('place', ['Position', 'Vị trí'], spots), size = range('size', ['Text size', 'Cỡ chữ'], 10, 6, 36, 'pt'), ink = color('color', ['Color', 'Màu'], '#333333'), margin = range('margin', ['Distance from the edge', 'Cách mép'], 10, 2, 40, 'mm');
/** Bottom left corner for a stamp in one of the six places. */
const corner = (page: { width: number; height: number }, stamp: { width: number; height: number }, spot: string, gap: number) => [spot[1] === 'l' ? gap : spot[1] === 'r' ? page.width - gap - stamp.width : (page.width - stamp.width) / 2, spot[0] === 'b' ? gap : page.height - gap - stamp.height] as const;
const formats = [['n', '1'], ['n-of', ['1 of 9', '1 trên 9']], ['n/n', '1 / 9'], ['page', ['Page 1', 'Trang 1']], ['page-of', ['Page 1 of 9', 'Trang 1 / 9']], ['roman', 'i, ii, iii']] as const;
export function roman(value: number) { let text = ''; for (const [size, letters] of [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']] as const) while (value >= size) { text += letters; value -= size; } return text; }

export const modes: readonly FileMode[] = [
  { id: 'watermark-pdf', accept: pdfTypes, max: 20, fields: [text('text', ['Watermark text', 'Chữ đóng dấu'], ['CONFIDENTIAL', 'BẢO MẬT']), select('layout', ['Layout', 'Bố cục'], [['diagonal', ['Diagonal', 'Chéo']], ['level', ['Level', 'Ngang']], ['tile', ['Repeat over the page', 'Lặp lại khắp trang']]]), range('size', ['Text size', 'Cỡ chữ'], 60, 8, 160, 'pt'), range('opacity', ['Opacity', 'Độ đậm'], 18, 3, 100, '%'), color('color', ['Color', 'Màu'], '#c92a2a'), pages], run: async (files, values, context) => ({ files: await each(files, context, async (file) => {
    const document = await openPdf(file), stamp = await makeStamp(document, values.text, { size: Number(values.size), color: paint(values.color), bold: true }), opacity = Number(values.opacity) / 100;
    for (const index of new Set(parsePages(values.pages ?? '', document.getPageCount()))) {
      const page = document.getPage(index), { width, height } = visible(page), angle = values.layout === 'level' ? 0 : values.layout === 'tile' ? 30 : Math.atan2(height, width) * 180 / Math.PI, radians = angle * Math.PI / 180;
      // Turning happens around the corner, so the corner is moved back by half the text.
      const centre = (x: number, y: number) => stamp.draw(page, x - (Math.cos(radians) * stamp.width - Math.sin(radians) * stamp.height) / 2, y - (Math.sin(radians) * stamp.width + Math.cos(radians) * stamp.height) / 2, { angle, opacity });
      if (values.layout !== 'tile') { centre(width / 2, height / 2); continue; }
      const across = Math.max(60, stamp.width * 1.1 + 30), up = Math.max(50, stamp.height + stamp.width * .5);
      for (let y = up / 2; y < height + up / 2; y += up) for (let x = across / 2; x < width + across / 2; x += across) centre(x, y);
    }
    return pdfFile(document, pdfStem(file) + '-watermark');
  }) }) },
  { id: 'add-page-numbers-to-pdf', accept: pdfTypes, fields: [select('format', ['Format', 'Kiểu số'], formats), place, number('start', ['First number', 'Số bắt đầu'], '1', 0, 1_000_000, ''), number('skip', ['Pages to leave out at the start', 'Bỏ qua mấy trang đầu'], '0', 0, 10_000, ''), size, ink, margin], async run([file], values, context) {
    const document = await openPdf(file), start = Number(values.start), skip = Number(values.skip), last = start + document.getPageCount() - skip - 1, cache = new Map();
    for (const [index, page] of document.getPages().entries()) {
      if (index < skip) continue;
      const n = start + index - skip, words = { n: String(n), 'n-of': context.t([`${n} of ${last}`, `${n} trên ${last}`]), 'n/n': `${n} / ${last}`, page: context.t([`Page ${n}`, `Trang ${n}`]), 'page-of': context.t([`Page ${n} of ${last}`, `Trang ${n} / ${last}`]), roman: roman(n) }[values.format]!;
      const stamp = await makeStamp(document, words, { size: Number(values.size), color: paint(values.color) }, cache);
      stamp.draw(page, ...corner(visible(page), stamp, values.place, Number(values.margin) * 72 / 25.4));
    }
    return { files: [await pdfFile(document, pdfStem(file) + '-numbered')] };
  } },
  { id: 'add-header-footer-to-pdf', accept: pdfTypes, fields: [...spots.map(([id, label]): Field => ({ id, kind: 'text', label, optional: true, example: id === 'tl' ? '{file}' : id === 'tr' ? '{date}' : id === 'bc' ? ['Page {page} of {pages}', 'Trang {page} / {pages}'] : undefined })), size, ink, margin, pages], async run([file], values, context) {
    if (!spots.some(([id]) => values[id]?.trim())) return { note: ['Fill in at least one place. {page}, {pages}, {date} and {file} are replaced.', 'Hãy điền ít nhất một vị trí. {page}, {pages}, {date} và {file} sẽ được thay.'] };
    const document = await openPdf(file), cache = new Map(), today = new Date().toLocaleDateString(context.locale === 'vi' ? 'vi-VN' : 'en-US', { dateStyle: 'medium' });
    for (const index of new Set(parsePages(values.pages ?? '', document.getPageCount()))) for (const [id] of spots) {
      if (!values[id]?.trim()) continue;
      const words = values[id].replace(/\{(page|pages|date|file)\}/g, (_, key) => ({ page: String(index + 1), pages: String(document.getPageCount()), date: today, file: pdfStem(file) })[key as 'page']), stamp = await makeStamp(document, words, { size: Number(values.size), color: paint(values.color) }, cache), page = document.getPage(index);
      stamp.draw(page, ...corner(visible(page), stamp, id, Number(values.margin) * 72 / 25.4));
    }
    return { files: [await pdfFile(document, pdfStem(file) + '-header')], note: ['{page}, {pages}, {date} and {file} are replaced.', '{page}, {pages}, {date} và {file} được thay bằng giá trị thật.'] };
  } },
  { id: 'bates-numbering', accept: pdfTypes, max: 100, ordered: true, fields: [text('prefix', ['Prefix', 'Tiền tố'], 'ABC-', true, 'DOC-'), number('start', ['First number', 'Số bắt đầu'], '1', 0, 999_999_999, ''), range('digits', ['Digits', 'Số chữ số'], 6, 3, 10), { ...place, initial: 'br' }, size, ink, margin, check('white', ['White box behind the number', 'Nền trắng sau số'])], async run(files, values, context) {
    const { rgb } = await import('@cantoo/pdf-lib'), table: string[][] = [];
    let next = Number(values.start);
    const results = await each(files, context, async (file) => {
      const document = await openPdf(file), cache = new Map(), from = next, name = (value: number) => (values.prefix ?? '') + String(value).padStart(Number(values.digits), '0');
      for (const page of document.getPages()) {
        const stamp = await makeStamp(document, name(next++), { size: Number(values.size), color: paint(values.color), bold: true }, cache), [x, y] = corner(visible(page), stamp, values.place, Number(values.margin) * 72 / 25.4);
        if (values.white === '1') { const a = visible(page).at(x - 3, y - 1), b = visible(page).at(x + stamp.width + 3, y + stamp.height + 1); page.drawRectangle({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y), color: rgb(1, 1, 1) }); }
        stamp.draw(page, x, y);
      }
      table.push([file.name, name(from), name(next - 1)]);
      return pdfFile(document, `${pdfStem(file)}-${name(from)}`);
    });
    return { files: results, table: { head: [['File', 'Tệp'], ['First', 'Số đầu'], ['Last', 'Số cuối']], rows: table } };
  } },
];
