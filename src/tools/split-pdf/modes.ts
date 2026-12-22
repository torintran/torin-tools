import type { FileMode } from '../../shared/file-tool/types.ts';
import { number, range, select } from '../../shared/image/fields.ts';
import { InputError, type Field } from '../../shared/quick-tool/types.ts';
import { openPdf, pdfFile, pdfStem, pdfTypes, takePages } from '../../shared/pdf/document.ts';
import { formatPages, parsePages } from '../../shared/pdf/pages.ts';

const pages: Field = { id: 'pages', kind: 'text', label: ['Pages', 'Trang'], example: '1-3, 5, 8-', hint: ['Press pages below, or type numbers, odd, even or last', 'Bấm trang bên dưới, hoặc gõ số, odd (lẻ), even (chẵn), last (cuối)'] };
export const modes: readonly FileMode[] = [
  { id: 'split-pdf', accept: pdfTypes, fields: [select('how', ['Split', 'Cách tách'], [['every', ['Every few pages', 'Sau mỗi vài trang']], ['ranges', ['By ranges', 'Theo khoảng trang']]]), number('every', ['Pages per file', 'Số trang mỗi tệp'], '1', 1, 10_000, ''), { id: 'ranges', kind: 'text', label: ['Ranges, one file each', 'Các khoảng, mỗi khoảng một tệp'], example: '1-3, 4-10, 11-', optional: true }], async run([file], values, context) {
    const source = await openPdf(file), count = source.getPageCount(), size = Math.floor(Number(values.every));
    const parts = values.how === 'every' ? Array.from({ length: Math.ceil(count / size) }, (_, part) => Array.from({ length: Math.min(size, count - part * size) }, (__, index) => part * size + index)) : (values.ranges ?? '').split(/[,;\n]+/).filter((part) => part.trim()).map((part) => parsePages(part.trim(), count));
    if (!parts.length) return {};
    if (parts.length > 1000) throw new InputError('That makes more than 1,000 files. Use more pages per file.', 'Sẽ tạo hơn 1.000 tệp. Hãy tăng số trang mỗi tệp.');
    const files = [];
    for (const [index, part] of parts.entries()) { files.push({ ...await pdfFile(await takePages(source, part), `${pdfStem(file)}-${String(index + 1).padStart(String(parts.length).length, '0')}`), detail: context.t(['Pages ', 'Trang ']) + formatPages(part) }); context.progress(index / parts.length); context.check(); }
    return { files };
  } },
  { id: 'extract-pdf-pages', accept: pdfTypes, pages: { field: 'pages' }, fields: [pages], async run([file], values) { const source = await openPdf(file), chosen = parsePages(values.pages, source.getPageCount()); return { files: [{ ...await pdfFile(await takePages(source, chosen), pdfStem(file) + '-pages'), detail: formatPages(chosen) }] }; } },
  { id: 'delete-pdf-pages', accept: pdfTypes, pages: { field: 'pages' }, fields: [{ ...pages, label: ['Pages to delete', 'Trang cần xóa'] }], async run([file], values, context) { const source = await openPdf(file), gone = new Set(parsePages(values.pages, source.getPageCount())), left = source.getPageIndices().filter((index) => !gone.has(index)); return { files: [{ ...await pdfFile(await takePages(source, left), pdfStem(file) + '-edited'), detail: context.t([`${left.length} pages left`, `Còn ${left.length} trang`]) }] }; } },
  { id: 'delete-blank-pdf-pages', accept: pdfTypes, action: ['Find blank pages', 'Tìm trang trắng'], fields: [range('ink', ['A page is blank below', 'Coi là trắng khi dưới'], 1, 0, 20, ['‰ of ink', '‰ mực'])], async run([file], values, context) {
    const { drawPage, eachPage } = await import('../../shared/pdf/render.ts'), source = await openPdf(file), blank: number[] = [];
    await eachPage(source.getPageIndices(), context, async (index) => {
      const { pen, width, height } = await drawPage(file, index, .6), { data } = pen.getImageData(0, 0, width, height);
      let ink = 0;
      for (let at = 0; at < data.length; at += 4) if (Math.abs(data[at] - data[0]) + Math.abs(data[at + 1] - data[1]) + Math.abs(data[at + 2] - data[2]) > 60) ink++;
      if (ink / (width * height) * 1000 <= Number(values.ink)) blank.push(index);
    });
    if (!blank.length) return { note: ['No blank pages found.', 'Không tìm thấy trang trắng.'] };
    return { files: [await pdfFile(await takePages(source, source.getPageIndices().filter((index) => !blank.includes(index))), pdfStem(file) + '-no-blanks')], rows: [[['Pages removed', 'Trang đã bỏ'], formatPages(blank)]] };
  } },
];
