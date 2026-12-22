import type { FileMode } from '../../shared/file-tool/types.ts';
import { pictureHint, range, select } from '../../shared/image/fields.ts';
import { drawFile, each, encode, imageTypes } from '../../shared/image/files.ts';
import { embedPicture, papers, pdfFile } from '../../shared/pdf/document.ts';

const mode = (id: string, accept: string): FileMode => ({ id, accept, max: 200, ordered: true, hint: pictureHint, action: ['Make PDF', 'Tạo PDF'], fields: [
  select('paper', ['Page size', 'Khổ trang'], [['fit', ['Same as the picture', 'Theo cỡ ảnh']], ['a4', 'A4'], ['letter', 'Letter'], ['a5', 'A5'], ['legal', 'Legal']], 'a4'), select('turn', ['Direction', 'Hướng giấy'], [['auto', ['Follow the picture', 'Theo ảnh']], ['tall', ['Portrait', 'Dọc']], ['wide', ['Landscape', 'Ngang']]]), range('margin', ['Margin', 'Lề'], 10, 0, 50, 'mm'), range('quality', ['Quality', 'Chất lượng'], 88, 30, 100, '%')], async run(files, values, context) {
  const { PDFDocument } = await import('@cantoo/pdf-lib'), target = await PDFDocument.create();
  await each(files, context, async (file) => {
    const { canvas, width, height, pen } = await drawFile(file), clear = file.type !== 'image/jpeg' && width * height < 4_000_000 && pen.getImageData(0, 0, width, height).data.some((value, at) => at % 4 === 3 && value < 255);
    // Redrawn, so the camera's rotation is applied and no location data ends up in the PDF.
    const image = await embedPicture(target, await encode(canvas, clear ? 'png' : 'jpeg', Number(values.quality))), gap = Number(values.margin) * 72 / 25.4;
    let page: readonly [number, number];
    if (values.paper === 'fit') page = [width * .75 + gap * 2, height * .75 + gap * 2];
    else { const [short, long] = papers[values.paper as 'a4'], wide = values.turn === 'wide' || (values.turn === 'auto' && width > height); page = wide ? [long, short] : [short, long]; }
    const scale = Math.min((page[0] - gap * 2) / width, (page[1] - gap * 2) / height), w = width * scale, h = height * scale;
    target.addPage([...page]).drawImage(image, { x: (page[0] - w) / 2, y: (page[1] - h) / 2, width: w, height: h });
  });
  return { files: [{ ...await pdfFile(target, 'images'), detail: context.t([`${files.length} page${files.length === 1 ? '' : 's'}`, `${files.length} trang`]) }] };
} });
export const modes: readonly FileMode[] = [mode('image-to-pdf', imageTypes), mode('jpg-to-pdf', '.jpg,.jpeg,image/jpeg'), mode('png-to-pdf', '.png,image/png')];
