import type { FileMode } from '../../shared/file-tool/types.ts';
import { check, range, select } from '../../shared/image/fields.ts';
import type { Field } from '../../shared/quick-tool/types.ts';
import { embedAll, openPdf, papers, paperOptions, pdfFile, pdfStem, pdfTypes, placePage, visible } from '../../shared/pdf/document.ts';
import { bookletOrder, parsePages } from '../../shared/pdf/pages.ts';

const paper = select('paper', ['Paper', 'Khổ giấy'], paperOptions), pages: Field = { id: 'pages', kind: 'text', label: ['Pages', 'Trang'], placeholder: ['All pages', 'Tất cả'], optional: true };
const grids: Record<string, readonly [columns: number, rows: number, wide: boolean]> = { 2: [2, 1, true], 4: [2, 2, false], 6: [2, 3, false], 8: [4, 2, true], 9: [3, 3, false], 16: [4, 4, false] };
const mm = 72 / 25.4;
/** Picture of a page for drawing the crop area on. */
export const pagePicture: NonNullable<FileMode['picture']> = async (file, values) => {
  const { drawPage } = await import('../../shared/pdf/render.ts'), { canvas } = await drawPage(file, Math.max(0, Math.floor(Number(values.page) || 1) - 1), 1.5);
  return new File([await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => { if (blob) resolve(blob); else reject(new Error('No picture')); }))], file.name + '.png', { type: 'image/png' });
};
export const modes: readonly FileMode[] = [
  { id: 'pdf-page-layout', accept: pdfTypes, fields: [select('per', ['Pages per sheet', 'Số trang mỗi tờ'], Object.keys(grids).map((key) => [key, key]), '2'), paper, range('gap', ['Gap', 'Khoảng cách'], 5, 0, 20, 'mm'), check('line', ['Line around each page', 'Viền quanh mỗi trang'], true)], async run([file], values) {
    const { PDFDocument, rgb } = await import('@cantoo/pdf-lib'), source = await openPdf(file), target = await PDFDocument.create(), list = source.getPages(), embedded = await embedAll(target, list), landscape = list[0] && visible(list[0]).width > visible(list[0]).height;
    const [across, down, wide] = grids[values.per], sideways = wide !== landscape, [columns, rows] = landscape && across !== down ? [down, across] : [across, down], [short, long] = papers[values.paper as 'a4'], [width, height] = sideways ? [long, short] : [short, long], gap = Number(values.gap) * mm;
    for (let start = 0; start < list.length; start += columns * rows) {
      const sheet = target.addPage([width, height]), w = (width - gap * (columns + 1)) / columns, h = (height - gap * (rows + 1)) / rows;
      for (let index = 0; index < columns * rows && start + index < list.length; index++) {
        const box = { x: gap + index % columns * (w + gap), y: height - gap - h - Math.floor(index / columns) * (h + gap), width: w, height: h }, page = embedded[start + index], spot = page ? placePage(sheet, page, visible(list[start + index]).turn, box) : box;
        if (values.line === '1') sheet.drawRectangle({ ...spot, borderColor: rgb(.6, .6, .6), borderWidth: .5 });
      }
    }
    return { files: [await pdfFile(target, `${pdfStem(file)}-${values.per}-up`)] };
  } },
  { id: 'pdf-booklet-maker', accept: pdfTypes, fields: [paper, range('margin', ['Margin', 'Lề'], 5, 0, 20, 'mm')], async run([file], values, context) {
    const { PDFDocument } = await import('@cantoo/pdf-lib'), source = await openPdf(file), target = await PDFDocument.create(), list = source.getPages(), embedded = await embedAll(target, list), order = bookletOrder(list.length), [short, long] = papers[values.paper as 'a4'], gap = Number(values.margin) * mm;
    for (let at = 0; at < order.length; at += 2) {
      const sheet = target.addPage([long, short]);
      for (const side of [0, 1]) { const index = order[at + side], page = embedded[index]; if (page) placePage(sheet, page, visible(list[index]).turn, { x: side * long / 2 + gap, y: gap, width: long / 2 - gap * 2, height: short - gap * 2 }); }
    }
    return { files: [await pdfFile(target, pdfStem(file) + '-booklet')], note: [`Print ${order.length / 4} sheet(s) on both sides, flipped on the short edge, then fold them together in the middle.`, `In ${order.length / 4} tờ hai mặt, lật theo cạnh ngắn, rồi gập đôi cả xấp ở giữa.`], rows: [[['Sheets of paper', 'Số tờ giấy'], context.num(order.length / 4)]] };
  } },
  { id: 'resize-pdf-pages', accept: pdfTypes, fields: [paper, range('scale', ['Content size', 'Cỡ nội dung'], 100, 30, 100, '%'), check('turn', ['Keep wide pages landscape', 'Giữ hướng ngang cho trang ngang'], true)], async run([file], values) {
    const { PDFDocument } = await import('@cantoo/pdf-lib'), source = await openPdf(file), target = await PDFDocument.create(), list = source.getPages(), embedded = await embedAll(target, list), [short, long] = papers[values.paper as 'a4'];
    list.forEach((page, index) => { const { width, height, turn } = visible(page), [w, h] = values.turn === '1' && width > height ? [long, short] : [short, long], sheet = target.addPage([w, h]), content = embedded[index]; if (content) placePage(sheet, content, turn, { x: 0, y: 0, width: w, height: h }, Number(values.scale) / 100); });
    return { files: [await pdfFile(target, `${pdfStem(file)}-${values.paper}`)], note: ['Links and form fields do not work in the new file.', 'Liên kết và ô biểu mẫu không hoạt động trong tệp mới.'] };
  } },
  { id: 'add-margins-to-pdf', accept: pdfTypes, fields: [...([['top', ['Top', 'Trên']], ['right', ['Right', 'Phải']], ['bottom', ['Bottom', 'Dưới']], ['left', ['Left', 'Trái']]] as const).map(([id, label]) => range(id, label, 10, 0, 100, 'mm')), pages], async run([file], values) {
    const document = await openPdf(file), side = (id: string) => Number(values[id]) * mm;
    for (const index of new Set(parsePages(values.pages ?? '', document.getPageCount()))) {
      const page = document.getPage(index), { at, width, height } = visible(page), a = at(-side('left'), -side('bottom')), b = at(width + side('right'), height + side('top')), box = [Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(a.x - b.x), Math.abs(a.y - b.y)] as const;
      page.setMediaBox(...box); page.setCropBox(...box);
    }
    return { files: [await pdfFile(document, pdfStem(file) + '-margins')], note: ['Pages grow by the margins. Use Resize PDF Pages after this to go back to A4 or Letter.', 'Trang lớn thêm theo lề. Dùng Đổi khổ trang PDF sau đó để về A4 hoặc Letter.'] };
  } },
  { id: 'crop-pdf', accept: pdfTypes, region: 'one', pageField: 'page', picture: pagePicture, fields: [{ id: 'page', kind: 'number', label: ['Draw on page', 'Vẽ trên trang'], initial: '1', min: 1 }, pages], async run([file], values, { regions }) {
    const document = await openPdf(file), area = regions.at(-1);
    if (!area) return {};
    for (const index of new Set(parsePages(values.pages ?? '', document.getPageCount()))) {
      const page = document.getPage(index), { at, width, height } = visible(page), a = at(area.x * width, (1 - area.y - area.height) * height), b = at((area.x + area.width) * width, (1 - area.y) * height);
      page.setCropBox(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(a.x - b.x), Math.abs(a.y - b.y));
    }
    return { files: [await pdfFile(document, pdfStem(file) + '-cropped')], note: ['The cut parts are hidden, not deleted. Use Redact PDF to remove secrets.', 'Phần bị cắt chỉ được ẩn, chưa bị xóa. Hãy dùng Che thông tin trong PDF để bỏ dữ liệu mật.'] };
  } },
];
