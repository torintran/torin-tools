import type { FileMode } from '../../shared/file-tool/types.ts';
import { check, select } from '../../shared/image/fields.ts';
import { each } from '../../shared/image/files.ts';
import { InputError } from '../../shared/quick-tool/types.ts';
import { openPdf, pdfFile, pdfTypes } from '../../shared/pdf/document.ts';

export const modes: readonly FileMode[] = [
  { id: 'merge-pdf', accept: pdfTypes, min: 2, max: 100, ordered: true, action: ['Merge PDFs', 'Ghép PDF'], hint: ['PDF files in the order you want. They never leave your browser.', 'Các tệp PDF theo thứ tự bạn muốn. Tệp không rời khỏi trình duyệt.'], fields: [check('even', ['Start each file on a right-hand page, for two-sided printing', 'Mỗi tệp bắt đầu ở trang lẻ, dùng khi in hai mặt'])], async run(files, values, context) {
    const { PDFDocument } = await import('@cantoo/pdf-lib'), target = await PDFDocument.create();
    await each(files, context, async (file) => {
      const source = await openPdf(file), pages = await target.copyPages(source, source.getPageIndices());
      const last = target.getPageCount() ? target.getPage(target.getPageCount() - 1).getSize() : undefined;
      if (values.even === '1' && target.getPageCount() % 2 && last) target.addPage([last.width, last.height]);
      for (const page of pages) target.addPage(page);
    });
    return { files: [{ ...await pdfFile(target, 'merged'), detail: context.t([`${target.getPageCount()} page${target.getPageCount() === 1 ? '' : 's'}`, `${target.getPageCount()} trang`]) }], note: ['Bookmarks and fillable form fields are not carried over; what is typed in a form stays visible.', 'Dấu trang và ô điền biểu mẫu không được giữ; nội dung đã điền vẫn hiển thị.'] };
  } },
  { id: 'interleave-pdf', accept: pdfTypes, min: 2, max: 2, ordered: true, hint: ['Two PDFs: the front sides, then the back sides.', 'Hai PDF: các mặt trước, rồi các mặt sau.'], fields: [select('second', ['Second file', 'Tệp thứ hai'], [['same', ['In the same order', 'Cùng thứ tự']], ['reverse', ['Last page first', 'Trang cuối trước']]], 'reverse')], async run([first, second], values) {
    const { PDFDocument } = await import('@cantoo/pdf-lib'), target = await PDFDocument.create(), [a, b] = [await openPdf(first), await openPdf(second)];
    if (Math.abs(a.getPageCount() - b.getPageCount()) > 1) throw new InputError(`The files have ${a.getPageCount()} and ${b.getPageCount()} pages. Fronts and backs must match.`, `Hai tệp có ${a.getPageCount()} và ${b.getPageCount()} trang. Số mặt trước và mặt sau phải khớp.`);
    const fronts = await target.copyPages(a, a.getPageIndices()), order = b.getPageIndices(), backs = await target.copyPages(b, values.second === 'reverse' ? order.reverse() : order);
    for (let index = 0; index < Math.max(fronts.length, backs.length); index++) { if (fronts[index]) target.addPage(fronts[index]); if (backs[index]) target.addPage(backs[index]); }
    return { files: [await pdfFile(target, 'combined')] };
  } },
];
