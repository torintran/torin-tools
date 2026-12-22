import { formatBytes } from '../../app/history/format.ts';
import type { FileMode } from '../../shared/file-tool/types.ts';
import { each } from '../../shared/image/files.ts';
import { InputError, type Field, type L, type Row } from '../../shared/quick-tool/types.ts';
import { openPdf, papers, pdfFile, pdfStem, pdfTypes, visible } from '../../shared/pdf/document.ts';

const keys = [['Title', ['Title', 'Tiêu đề']], ['Author', ['Author', 'Tác giả']], ['Subject', ['Subject', 'Chủ đề']], ['Keywords', ['Keywords', 'Từ khóa']]] as const satisfies readonly (readonly [string, L])[];
/** "A4", or the size in millimetres. */
export function paperName(width: number, height: number) {
  const [short, long] = [Math.min(width, height), Math.max(width, height)], known = Object.entries(papers).find(([, [w, h]]) => Math.abs(w - short) < 3 && Math.abs(h - long) < 3), size = `${Math.round(width / 72 * 25.4)} × ${Math.round(height / 72 * 25.4)} mm`;
  return known ? `${known[0].length < 3 ? known[0].toUpperCase() : known[0][0].toUpperCase() + known[0].slice(1)} (${size})` : size;
}
export const modes: readonly FileMode[] = [
  { id: 'pdf-inspector', accept: pdfTypes, fields: [], async run([file], _, context) {
    const { PDFDict, PDFName } = await import('@cantoo/pdf-lib'), { readPdf } = await import('../../shared/pdf/render.ts'), { pictures } = await import('../../shared/pdf/images.ts'), document = await openPdf(file), reader = await readPdf(file), { info } = await reader.getMetadata() as unknown as { info: Record<string, unknown> }, fonts = new Set<string>(), sizes = new Map<string, number>();
    for (const [, object] of document.context.enumerateIndirectObjects()) if (object instanceof PDFDict && object.get(PDFName.of('Type')) === PDFName.of('Font')) { const name = object.lookup(PDFName.of('BaseFont')); if (name instanceof PDFName) fonts.add(name.decodeText().replace(/^[A-Z]{6}\+/, '')); }
    for (const page of document.getPages()) { const { width, height } = visible(page), name = paperName(width, height); sizes.set(name, (sizes.get(name) ?? 0) + 1); }
    const date = (value?: Date) => value && !Number.isNaN(value.getTime()) ? value.toLocaleString(context.locale === 'vi' ? 'vi-VN' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' }) : '', safe = <T>(read: () => T) => { try { return read(); } catch { return undefined; } };
    const images = pictures(document), fields = safe(() => document.getForm().getFields().length) ?? 0, files = (await reader.getAttachments())?.size ?? 0, yes = (value: unknown) => context.t(value ? ['Yes', 'Có'] : ['No', 'Không']);
    const rows: (Row | false | '')[] = [[['Pages', 'Số trang'], context.num(document.getPageCount())], [['Page size', 'Khổ trang'], [...sizes].map(([name, count]) => sizes.size > 1 ? `${name}: ${count}` : name).join('; ')], [['File size', 'Dung lượng'], formatBytes(file.size, context.locale)], [['PDF version', 'Phiên bản PDF'], String(info.PDFFormatVersion ?? '?')], ...keys.map(([key, label]): Row | false => typeof info[key] === 'string' && info[key] !== '' && [label, String(info[key])]),
      typeof info.Creator === 'string' && [['Made with', 'Tạo bằng'], String(info.Creator)], typeof info.Producer === 'string' && [['PDF writer', 'Bộ ghi PDF'], String(info.Producer)], [['Created', 'Ngày tạo'], date(safe(() => document.getCreationDate())) || '–'], [['Changed', 'Ngày sửa'], date(safe(() => document.getModificationDate())) || '–'],
      [['Fonts', 'Phông chữ'], [...fonts].join(', ') || '–'], [['Pictures', 'Số ảnh'], `${context.num(images.length)} (${formatBytes(images.reduce((sum, { stream }) => sum + stream.contents.length, 0), context.locale)})`], [['Form fields', 'Ô biểu mẫu'], context.num(fields)], [['Attached files', 'Tệp đính kèm'], context.num(files)], [['Tagged for screen readers', 'Có thẻ cho trình đọc màn hình'], yes(await reader.getMarkInfo().then((mark) => mark?.Marked))]];
    return { rows: rows.filter((row): row is Row => Boolean(row)) };
  } },
  { id: 'edit-pdf-metadata', accept: pdfTypes, fields: keys.map(([id, label]): Field => ({ id, kind: 'text', label, optional: true, placeholder: ['Leave as it is', 'Giữ nguyên'] })), async run([file], values) {
    if (!keys.some(([id]) => values[id])) return {};
    const { PDFName } = await import('@cantoo/pdf-lib'), document = await openPdf(file);
    if (values.Title) document.setTitle(values.Title, { showInWindowTitleBar: true });
    if (values.Author) document.setAuthor(values.Author);
    if (values.Subject) document.setSubject(values.Subject);
    if (values.Keywords) document.setKeywords(values.Keywords.split(',').map((word) => word.trim()));
    document.setModificationDate(new Date());
    // The XML copy of these facts would still show the old ones.
    document.catalog.delete(PDFName.of('Metadata'));
    return { files: [await pdfFile(document, pdfStem(file) + '-edited')] };
  } },
  { id: 'remove-pdf-metadata', accept: pdfTypes, max: 50, fields: [], async run(files, _, context) {
    const { PDFDict, PDFName, PDFRawStream, PDFRef } = await import('@cantoo/pdf-lib');
    return { files: await each(files, context, async (file) => {
      const document = await openPdf(file), { context: objects } = document, { Info: info } = objects.trailerInfo;
      for (const [ref, object] of objects.enumerateIndirectObjects()) {
        const dict = object instanceof PDFRawStream ? object.dict : object instanceof PDFDict ? object : undefined;
        if (object instanceof PDFRawStream && object.dict.get(PDFName.of('Type')) === PDFName.of('Metadata')) objects.delete(ref);
        else for (const key of ['Metadata', 'PieceInfo', 'LastModified']) dict?.delete(PDFName.of(key));
      }
      if (info instanceof PDFRef) objects.delete(info);
      delete objects.trailerInfo.Info;
      return pdfFile(document, pdfStem(file) + '-clean', file.size);
    }), note: ['Title, author, dates and program names are gone. Names written on the pages or in comments stay.', 'Đã xóa tiêu đề, tác giả, ngày giờ và tên phần mềm. Tên viết trên trang hoặc trong ghi chú vẫn còn.'] };
  } },
  { id: 'pdf-page-counter', accept: pdfTypes, max: 500, fields: [], async run(files, _, context) {
    const counts = await each(files, context, async (file) => { const pages = (await openPdf(file)).getPages(), { width, height } = visible(pages[0]); return [pages.length, paperName(width, height)] as const; });
    return { rows: [[['Total pages', 'Tổng số trang'], context.num(counts.reduce((sum, [count]) => sum + count, 0))], [['Files', 'Số tệp'], context.num(files.length)]], table: { head: [['File', 'Tệp'], ['Pages', 'Số trang'], ['First page', 'Trang đầu'], ['Size', 'Dung lượng']], rows: counts.map(([count, size], index) => [files[index].name, context.num(count), size, formatBytes(files[index].size, context.locale)]) } };
  } },
  { id: 'extract-pdf-attachments', accept: pdfTypes, fields: [], async run([file]) {
    const { readPdf } = await import('../../shared/pdf/render.ts'), document = await readPdf(file), found = [...await document.getAttachments() ?? []] as [string, { filename: string }][];
    if (!found.length) throw new InputError('There are no attached files in this PDF.', 'PDF này không có tệp đính kèm.');
    const files = [];
    for (const [id, { filename }] of found) { const content = await document.getAttachmentContent(id) as Uint8Array | null; if (content) files.push({ name: filename.replace(/[\\/]/g, '-'), blob: new Blob([content as BlobPart]) }); }
    return { files };
  } },
  { id: 'flatten-pdf', accept: pdfTypes, max: 20, fields: [], async run(files, _, context) {
    let total = 0;
    const results = await each(files, context, async (file) => { const document = await openPdf(file), form = document.getForm(); total += form.getFields().length; form.flatten(); return pdfFile(document, pdfStem(file) + '-flat'); });
    return { files: results, note: total ? [`${total} form field(s) are now part of the page and can no longer be changed.`, `${total} ô biểu mẫu đã thành nội dung trang và không sửa được nữa.`] : ['These files have no form fields.', 'Các tệp này không có ô biểu mẫu.'] };
  } },
];
