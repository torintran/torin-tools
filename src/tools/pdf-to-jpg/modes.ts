import type { FileContext, FileMode } from '../../shared/file-tool/types.ts';
import { quality, select } from '../../shared/image/fields.ts';
import { encode, extension, makeCanvas, type Format } from '../../shared/image/files.ts';
import { InputError, type Field, type Values } from '../../shared/quick-tool/types.ts';
import { openPdf, pdfStem, pdfTypes } from '../../shared/pdf/document.ts';
import { parsePages } from '../../shared/pdf/pages.ts';

const pages: Field = { id: 'pages', kind: 'text', label: ['Pages', 'Trang'], placeholder: ['All pages', 'Tất cả'], optional: true }, dpi = select('dpi', ['Resolution', 'Độ phân giải'], [['96', ['96 DPI (screen)', '96 DPI (màn hình)']], ['150', '150 DPI'], ['300', ['300 DPI (print)', '300 DPI (in ấn)']], ['600', '600 DPI']], '150');
async function images(file: File, values: Values, context: FileContext, format: Format) {
  const { drawPage, eachPage, readPdf } = await import('../../shared/pdf/render.ts'), { numPages } = await readPdf(file);
  return { files: await eachPage(parsePages(values.pages ?? '', numPages), context, async (index) => {
    const { canvas, width, height } = await drawPage(file, index, Number(values.dpi) / 72), blob = await encode(canvas, format, Number(values.quality ?? 90));
    canvas.width = canvas.height = 0;
    return { name: `${pdfStem(file)}-${String(index + 1).padStart(String(numPages).length, '0')}.${extension[format]}`, blob, detail: `${width} × ${height} px` };
  }) };
}
const mode = (id: string, format: Format): FileMode => ({ id, accept: pdfTypes, action: ['Convert', 'Chuyển đổi'], fields: [pages, dpi, ...(format === 'png' ? [] : [quality])], run: ([file], values, context) => images(file, values, context, format) });
export const modes: readonly FileMode[] = [
  mode('pdf-to-jpg', 'jpeg'), mode('pdf-to-png', 'png'), mode('pdf-to-webp', 'webp'),
  { id: 'extract-images-from-pdf', accept: pdfTypes, action: ['Extract images', 'Lấy ảnh'], fields: [], async run([file], _, context) {
    const { drawPicture, pictures } = await import('../../shared/pdf/images.ts'), files = [];
    let skipped = 0;
    for (const picture of pictures(await openPdf(file))) {
      const name: string = `${pdfStem(file)}-image-${files.length + 1}`, detail = `${picture.width} × ${picture.height} px`;
      if (picture.kind === 'jpeg') files.push({ name: name + '.jpg', blob: new Blob([picture.bytes() as BlobPart], { type: 'image/jpeg' }), detail });
      else if (picture.kind === 'raw') try { files.push({ name: name + '.png', blob: await encode((await drawPicture(picture)).canvas, 'png'), detail }); } catch { skipped++; }
      else skipped++;
      context.check();
    }
    if (!files.length && !skipped) throw new InputError('There are no pictures in this PDF. To save whole pages, use PDF to JPG.', 'PDF này không chứa ảnh. Để lưu cả trang, hãy dùng PDF sang JPG.');
    return { files, note: skipped ? [`${skipped} picture(s) use a format this tool cannot save. Use PDF to PNG for those pages.`, `${skipped} ảnh dùng định dạng công cụ chưa lưu được. Hãy dùng PDF sang PNG cho các trang đó.`] : undefined };
  } },
  { id: 'pdf-to-long-image', accept: pdfTypes, action: ['Convert', 'Chuyển đổi'], fields: [pages, { ...dpi, initial: '96' }, select('format', ['Save as', 'Lưu dạng'], [['jpeg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']])], async run([file], values, context) {
    const { drawPage, eachPage, readPdf } = await import('../../shared/pdf/render.ts'), { numPages } = await readPdf(file), drawn = await eachPage(parsePages(values.pages ?? '', numPages), context, (index) => drawPage(file, index, Number(values.dpi) / 72));
    const made = makeCanvas(Math.max(...drawn.map(({ width }) => width)), drawn.reduce((sum, { height }) => sum + height, 0)), format = values.format as Format;
    made.pen.fillStyle = '#ffffff'; made.pen.fillRect(0, 0, made.width, made.height);
    let top = 0;
    for (const { canvas, width, height } of drawn) { made.pen.drawImage(canvas, (made.width - width) / 2, top); top += height; }
    return { files: [{ name: `${pdfStem(file)}.${extension[format]}`, blob: await encode(made.canvas, format, 90), detail: `${made.width} × ${made.height} px` }] };
  } },
];
