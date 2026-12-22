import type { FileContext, FileMode } from '../../shared/file-tool/types.ts';
import type { Field, Values } from '../../shared/quick-tool/types.ts';
import { color, output, outputFormat, paint, pictureHint, range } from '../../shared/image/fields.ts';
import { drawFile, each, encode, imageTypes, saved } from '../../shared/image/files.ts';
import { filterCanvas } from '../../shared/image/filter-canvas.ts';
import { parseHex } from '../../shared/image/filters.ts';
import type { Step } from '../../shared/image/operations.ts';

const strength = range('amount', ['Strength', 'Độ mạnh'], 100, 0, 100, '%');
async function filter(files: readonly File[], values: Values, context: FileContext, suffix: string, steps: readonly Step[]) {
  return { files: await each(files, context, async (file) => {
    const canvas = await filterCanvas(await drawFile(file), steps), format = outputFormat(values, file);
    return saved(file, suffix, format, await encode(canvas, format, 92), canvas);
  }) };
}
/** A page with one filter: its settings are `amount`, `second` and the colours `a` and `b`. */
const single = (id: string, name: string, fields: readonly Field[]): FileMode => ({ id, accept: imageTypes, max: 50, hint: pictureHint, fields: [...fields, output],
  run: (files, values, context) => filter(files, values, context, '-' + name, [[name, { amount: Number(values.amount ?? 0), second: Number(values.second ?? 0), a: parseHex(paint(values.a ?? '#000000')), b: parseHex(paint(values.b ?? '#ffffff')) }]]) });

export const modes: readonly FileMode[] = [
  { id: 'photo-editor', accept: imageTypes, max: 50, hint: pictureHint, fields: [range('brightness', ['Brightness', 'Độ sáng'], 0, -100, 100), range('contrast', ['Contrast', 'Tương phản'], 0, -100, 100), range('saturation', ['Saturation', 'Độ rực màu'], 0, -100, 100), range('hue', ['Hue', 'Sắc màu'], 0, -180, 180, '°'), range('sepia', ['Sepia', 'Nâu cổ điển'], 0, 0, 100, '%'), range('sharpen', ['Sharpness', 'Độ nét'], 0, 0, 100), range('blur', ['Blur', 'Làm mờ'], 0, 0, 40, 'px'), range('vignette', ['Vignette', 'Tối viền'], 0, 0, 100, '%'), range('grain', ['Grain', 'Hạt phim'], 0, 0, 100), output],
    run: (files, values, context) => {
      const amount = (id: string) => Number(values[id]), steps: Step[] = [];
      if (amount('brightness') || amount('contrast')) steps.push(['brightness', { amount: amount('brightness'), second: amount('contrast') }]);
      for (const name of ['saturation', 'hue', 'sepia', 'sharpen', 'blur']) if (amount(name)) steps.push([name, { amount: amount(name) }]);
      if (amount('vignette')) steps.push(['vignette', { amount: amount('vignette'), second: 35 }]);
      if (amount('grain')) steps.push(['grain', { amount: amount('grain') }]);
      return filter(files, values, context, '-edited', steps);
    } },
  single('grayscale-image', 'grayscale', [strength]), single('sepia-image', 'sepia', [strength]), single('invert-image', 'invert', [strength]),
  single('black-and-white-image', 'threshold', [range('amount', ['Threshold', 'Ngưỡng'], 50, 1, 99, '%')]),
  single('duotone-image', 'duotone', [color('a', ['Dark color', 'Màu tối'], '#103d35'), color('b', ['Light color', 'Màu sáng'], '#f2c14e')]),
  single('colorize-image', 'colorize', [color('a', ['Tint', 'Màu phủ'], '#3f8f78'), strength]),
  single('change-image-hue', 'hue', [range('amount', ['Hue', 'Sắc màu'], 90, -180, 180, '°')]),
  single('image-gamma-correction', 'gamma', [range('amount', ['Gamma', 'Gamma'], 140, 20, 400, '%')]),
  single('posterize-image', 'posterize', [range('amount', ['Levels per channel', 'Số mức mỗi kênh'], 4, 2, 16)]),
  single('solarize-image', 'solarize', [range('amount', ['Threshold', 'Ngưỡng'], 50, 0, 100, '%')]),
  single('blur-image', 'blur', [range('amount', ['Radius', 'Bán kính'], 8, 1, 100, 'px')]),
  single('sharpen-image', 'sharpen', [range('amount', ['Strength', 'Độ mạnh'], 40, 1, 100)]),
  single('pixelate-image', 'pixelate', [range('amount', ['Block size', 'Cỡ ô'], 12, 2, 100, 'px')]),
  single('halftone-image', 'halftone', [range('amount', ['Dot spacing', 'Khoảng cách chấm'], 8, 3, 40, 'px'), color('a', ['Ink', 'Màu mực'], '#14242b'), color('b', ['Paper', 'Màu giấy'], '#ffffff')]),
  single('emboss-image', 'emboss', [range('amount', ['Depth', 'Độ nổi'], 50, 5, 100)]),
  single('image-edge-detection', 'edges', [range('amount', ['Strength', 'Độ mạnh'], 100, 10, 300, '%')]),
  single('photo-to-sketch', 'sketch', [range('amount', ['Line width', 'Độ dày nét'], 40, 8, 200)]),
  single('add-vignette-to-image', 'vignette', [range('amount', ['Darkness', 'Độ tối'], 70, 0, 100, '%'), range('second', ['Clear center', 'Vùng sáng giữa'], 35, 0, 90, '%')]),
  single('add-film-grain', 'grain', [range('amount', ['Grain', 'Độ hạt'], 35, 1, 100)]),
];
