import type { FileMode } from '../../shared/file-tool/types.ts';
import { select } from '../../shared/image/fields.ts';
import { each, encode, scaled } from '../../shared/image/files.ts';
import { openPdf, pdfFile, pdfStem, pdfTypes } from '../../shared/pdf/document.ts';

const levels = { light: [2400, 82], medium: [1600, 68], strong: [1000, 50] } as const;
export const modes: readonly FileMode[] = [
  { id: 'compress-pdf', accept: pdfTypes, max: 20, action: ['Compress', 'Nén'], fields: [select('level', ['Compression', 'Mức nén'], [['light', ['Light, best quality', 'Nhẹ, chất lượng cao']], ['medium', ['Medium', 'Vừa']], ['strong', ['Strong', 'Mạnh']], ['pages', ['Pages as pictures (for scans)', 'Trang thành ảnh (cho bản quét)']]], 'medium')], async run(files, values, context) {
    const { drawPicture, pictures, replacePicture } = await import('../../shared/pdf/images.ts'), { rasterize } = await import('../../shared/pdf/raster.ts');
    let same = 0;
    const results = await each(files, context, async (file) => {
      if (values.level === 'pages') return pdfFile(await rasterize(file, 110, 60, context), pdfStem(file) + '-compressed', file.size);
      const document = await openPdf(file), [limit, quality] = levels[values.level as keyof typeof levels], found = pictures(document).filter(({ kind, stream }) => kind !== 'other' && stream.contents.length > 8000);
      for (const [index, picture] of found.entries()) {
        context.progress(index / found.length);
        try {
          const { canvas } = await drawPicture(picture), scale = Math.min(1, limit / Math.max(canvas.width, canvas.height)), small = scale < 1 ? scaled(canvas, canvas.width * scale, canvas.height * scale) : canvas, bytes = new Uint8Array(await (await encode(small, 'jpeg', quality)).arrayBuffer());
          if (bytes.length < picture.stream.contents.length * .95) replacePicture(document, picture, bytes, small.width, small.height);
        } catch { /* A picture the browser cannot read stays as it is. */ }
        context.check();
      }
      const made = await pdfFile(document, pdfStem(file) + '-compressed', file.size);
      if (made.blob.size < file.size) return made;
      same++;
      return { name: file.name, blob: file, before: file.size };
    });
    return { files: results, note: same ? [`${same} file(s) were already as small as this setting makes them, so the original is kept.`, `${same} tệp đã nhỏ sẵn ở mức này nên giữ bản gốc.`] : values.level === 'pages' ? ['Text in these files can no longer be selected or searched.', 'Không còn chọn hay tìm được chữ trong các tệp này.'] : ['Only pictures are compressed. Text stays sharp and searchable.', 'Chỉ nén ảnh bên trong. Chữ vẫn nét và tìm kiếm được.'] };
  } },
  { id: 'grayscale-pdf', accept: pdfTypes, action: ['Convert', 'Chuyển đổi'], fields: [select('dpi', ['Sharpness', 'Độ nét'], [['150', '150 DPI'], ['220', '220 DPI'], ['300', '300 DPI']])], async run([file], values, context) {
    const { rasterize } = await import('../../shared/pdf/raster.ts'), { filterCanvas } = await import('../../shared/image/filter-canvas.ts');
    return { files: [await pdfFile(await rasterize(file, Number(values.dpi), 80, context, async (drawn) => { await filterCanvas(drawn, [['grayscale', { amount: 100 }]]); }), pdfStem(file) + '-gray', file.size)], note: ['Pages become pictures, so text can no longer be selected.', 'Trang trở thành ảnh nên không còn chọn được chữ.'] };
  } },
];
