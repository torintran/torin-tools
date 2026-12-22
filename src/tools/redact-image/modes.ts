import type { FileMode, Region } from '../../shared/file-tool/types.ts';
import type { L, Values } from '../../shared/quick-tool/types.ts';
import { color, output, outputFormat, paint, pictureHint, range } from '../../shared/image/fields.ts';
import { drawFile, encode, imageTypes, makeCanvas, saved } from '../../shared/image/files.ts';
import { filterCanvas } from '../../shared/image/filter-canvas.ts';

type Drawn = Awaited<ReturnType<typeof drawFile>>;
type Box = readonly [left: number, top: number, width: number, height: number];
const cover = (suffix: string, work: (drawn: Drawn, box: Box, values: Values) => void | Promise<void>, note: L): FileMode['run'] => async ([file], values, { regions }) => {
  const drawn = await drawFile(file), format = outputFormat(values, file);
  for (const { x, y, width, height } of regions as readonly Region[]) { const left = Math.floor(x * drawn.width), top = Math.floor(y * drawn.height); await work(drawn, [left, top, Math.max(1, Math.ceil((x + width) * drawn.width) - left), Math.max(1, Math.ceil((y + height) * drawn.height) - top)], values); }
  return regions.length ? { files: [saved(file, suffix, format, await encode(drawn.canvas, format, 92), drawn)], note } : {};
};
/** Filters one box of the picture on its own, so nothing outside it is touched or needed. */
const patch = (name: string) => async (drawn: Drawn, [left, top, width, height]: Box, values: Values) => {
  const made = makeCanvas(width, height);
  made.pen.drawImage(drawn.canvas, -left, -top);
  drawn.pen.drawImage(await filterCanvas(made, [[name, { amount: Number(values.amount) }]]), left, top);
};
const weak: L = ['Blur and pixels can sometimes be undone for text and numbers. Use Redact Image for secrets.', 'Chữ và số bị làm mờ hoặc vỡ ô đôi khi vẫn khôi phục được. Hãy dùng Che thông tin trong ảnh cho dữ liệu mật.'];
export const modes: readonly FileMode[] = [
  { id: 'redact-image', accept: imageTypes, hint: pictureHint, region: 'many', fields: [color('color', ['Cover color', 'Màu che'], '#000000'), output], run: cover('-redacted', ({ pen }, box, values) => { pen.fillStyle = paint(values.color); pen.fillRect(...box); }, ['Covered pixels are replaced, not hidden, and the new file has no metadata.', 'Điểm ảnh bị che được thay hẳn, không chỉ ẩn đi. Tệp mới không chứa siêu dữ liệu.']) },
  { id: 'blur-part-of-image', accept: imageTypes, hint: pictureHint, region: 'many', fields: [range('amount', ['Blur', 'Độ mờ'], 20, 2, 100, 'px'), output], run: cover('-blurred', patch('blur'), weak) },
  { id: 'pixelate-part-of-image', accept: imageTypes, hint: pictureHint, region: 'many', fields: [range('amount', ['Block size', 'Cỡ ô'], 18, 4, 120, 'px'), output], run: cover('-pixelated', patch('pixelate'), weak) },
];
