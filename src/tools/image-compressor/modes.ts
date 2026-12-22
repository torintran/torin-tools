import type { FileContext, FileMode, OutputFile } from '../../shared/file-tool/types.ts';
import { InputError, type Values } from '../../shared/quick-tool/types.ts';
import { check, number, pictureHint, range, select } from '../../shared/image/fields.ts';
import { drawFile, each, encode, formatOf, imageTypes, saved, scaled, type Format } from '../../shared/image/files.ts';

const level = range('quality', ['Quality', 'Chất lượng'], 75, 10, 95, '%'), colors = range('colors', ['Colors', 'Số màu'], 256, 8, 256);
const longest = number('longest', ['Longest side at most', 'Cạnh dài tối đa'], '', 16, 16_384, 'px', true);
async function squeeze(canvas: HTMLCanvasElement, format: Format, quality: number, count: number, smooth: boolean) {
  if (format !== 'png') return encode(canvas, format, quality);
  const { encodePalettePng } = await import('../../shared/image/png.ts');
  return encodePalettePng(canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, count, smooth);
}
async function compress(files: readonly File[], values: Values, context: FileContext, format?: Format) {
  let kept = 0;
  const results = await each(files, context, async (file) => {
    const drawn = await drawFile(file), limit = Number(values.longest) || Infinity, scale = Math.min(1, limit / Math.max(drawn.width, drawn.height));
    const canvas = scale < 1 ? scaled(drawn.canvas, drawn.width * scale, drawn.height * scale) : drawn.canvas;
    const type = format ?? (values.format === 'same' || !values.format ? formatOf(file) : values.format as Format);
    const blob = await squeeze(canvas, type, Number(values.quality), Number(values.colors ?? 256), values.smooth !== '0');
    // A picture that is already well compressed can grow; the original is then the better file.
    if (blob.size >= file.size && scale === 1 && type === formatOf(file) && file.type === blob.type) { kept++; return { name: file.name, blob: file, detail: `${canvas.width} × ${canvas.height} px`, before: file.size } satisfies OutputFile; }
    return saved(file, '-compressed', type, blob, canvas, true);
  });
  return { files: results, ...(kept ? { note: [`${kept} picture(s) could not be made smaller, so the original is kept. Try a lower setting.`, `${kept} ảnh không giảm được nữa nên giữ nguyên bản gốc. Hãy thử mức thấp hơn.`] as const } : {}) };
}
const single = (id: string, accept: string, format: Format, field: FileMode['fields'][number]): FileMode => ({ id, accept, max: 100, hint: pictureHint, fields: [field, longest, ...(format === 'png' ? [check('smooth', ['Smooth gradients (larger file)', 'Chuyển màu mịn (tệp lớn hơn)'], true)] : [])], run: (files, values, context) => compress(files, values, context, format) });

export const modes: readonly FileMode[] = [
  { id: 'image-compressor', accept: imageTypes, max: 100, hint: pictureHint, fields: [select('format', ['Save as', 'Lưu dạng'], [['same', ['Same as the original', 'Giữ như ảnh gốc']], ['webp', ['WebP (smallest)', 'WebP (nhỏ nhất)']], ['jpeg', 'JPG']]), level, longest], run: (files, values, context) => compress(files, values, context) },
  single('compress-jpg', '.jpg,.jpeg,image/jpeg', 'jpeg', level), single('compress-png', '.png,image/png', 'png', colors), single('compress-webp', '.webp,image/webp', 'webp', level),
  { id: 'compress-image-to-size', accept: imageTypes, max: 50, hint: pictureHint, action: ['Compress', 'Nén ảnh'], fields: [number('target', ['Largest file size', 'Dung lượng tối đa'], '200', 5, 50_000, 'KB'), select('format', ['Save as', 'Lưu dạng'], [['jpeg', 'JPG'], ['webp', 'WebP']])], async run(files, values, context) {
    const limit = Number(values.target) * 1024, format = values.format as Format;
    return { files: await each(files, context, async (file) => {
      let { canvas } = await drawFile(file);
      if (file.size <= limit && file.type === 'image/' + format) return { name: file.name, blob: file, detail: `${canvas.width} × ${canvas.height} px`, before: file.size };
      for (let round = 0; round < 12; round++) {
        let low = 30, high = 95, best: Blob | undefined;
        while (low <= high) {
          const middle = low + high >> 1, blob = await encode(canvas, format, middle);
          context.check();
          if (blob.size <= limit) { best = blob; low = middle + 1; } else high = middle - 1;
        }
        if (best) return saved(file, '-compressed', format, best, canvas, true);
        // Below quality 30 blocks show, so the picture is made smaller instead.
        canvas = scaled(canvas, canvas.width * .8, canvas.height * .8);
      }
      throw new InputError(`“${file.name}” cannot be made that small.`, `Không thể nén “${file.name}” nhỏ đến mức đó.`);
    }), note: ['Quality goes down first. If that is not enough, the picture is also made smaller.', 'Công cụ giảm chất lượng trước, nếu chưa đủ mới thu nhỏ kích thước ảnh.'] };
  } },
];
