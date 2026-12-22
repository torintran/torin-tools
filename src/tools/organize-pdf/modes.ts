import type { FileMode } from '../../shared/file-tool/types.ts';
import { select } from '../../shared/image/fields.ts';
import { openPdf, pdfFile, pdfStem, pdfTypes, takePages } from '../../shared/pdf/document.ts';
import { parseOrder, parsePages } from '../../shared/pdf/pages.ts';

const turn = async (page: { getRotation: () => { angle: number }; setRotation: (value: never) => void }, by: number) => { const { degrees } = await import('@cantoo/pdf-lib'); page.setRotation(degrees((page.getRotation().angle + by) % 360) as never); };
export const modes: readonly FileMode[] = [
  { id: 'organize-pdf', accept: pdfTypes, pages: { field: 'order', arrange: true }, fields: [{ id: 'order', kind: 'text', label: ['Page order', 'Thứ tự trang'], example: '3, 1, 2r90, 5-8', optional: true, hint: ['Move pages below, or type. r90 turns a page by 90°', 'Di chuyển trang bên dưới, hoặc gõ. r90 xoay trang 90°'] }], async run([file], values, context) {
    const source = await openPdf(file), order = parseOrder(values.order ?? '', source.getPageCount()), target = await takePages(source, order.map(({ page }) => page));
    for (const [index, item] of order.entries()) if (item.turn) await turn(target.getPage(index), item.turn);
    return { files: [{ ...await pdfFile(target, pdfStem(file) + '-organized'), detail: context.t([`${order.length} page${order.length === 1 ? '' : 's'}`, `${order.length} trang`]) }] };
  } },
  { id: 'rotate-pdf', accept: pdfTypes, pages: { field: 'pages' }, fields: [select('turn', ['Turn', 'Xoay'], [['90', ['90° clockwise', '90° theo chiều kim đồng hồ']], ['180', '180°'], ['270', ['90° counterclockwise', '90° ngược chiều kim đồng hồ']]]), { id: 'pages', kind: 'text', label: ['Pages', 'Trang'], placeholder: ['All pages', 'Tất cả'], optional: true }], async run([file], values) {
    const source = await openPdf(file);
    for (const index of new Set(parsePages(values.pages ?? '', source.getPageCount()))) await turn(source.getPage(index), Number(values.turn));
    return { files: [await pdfFile(source, pdfStem(file) + '-rotated')] };
  } },
  { id: 'reverse-pdf', accept: pdfTypes, fields: [], async run([file]) { const source = await openPdf(file); return { files: [await pdfFile(await takePages(source, source.getPageIndices().reverse()), pdfStem(file) + '-reversed')] }; } },
];
