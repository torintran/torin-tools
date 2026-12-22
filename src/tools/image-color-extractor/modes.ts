import type { FileMode } from '../../shared/file-tool/types.ts';
import { check, pictureHint, range, select } from '../../shared/image/fields.ts';
import { imageTypes, loadImage, scaled } from '../../shared/image/files.ts';
import { hexOf, luma, mainColors } from '../../shared/image/filters.ts';

const ramps: Record<string, string> = { standard: ' .:-=+*#%@', detailed: ' .\'`^",:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$', blocks: ' ░▒▓█' };
export const modes: readonly FileMode[] = [
  { id: 'image-color-extractor', accept: imageTypes, hint: pictureHint, fields: [range('count', ['Colors', 'Số màu'], 6, 2, 16)], async run([file], values, context) {
    const image = await loadImage(file), scale = Math.min(1, 240 / Math.max(image.naturalWidth, image.naturalHeight)), canvas = scaled(image, image.naturalWidth * scale, image.naturalHeight * scale);
    const colors = mainColors(canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height), Number(values.count));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${colors.length * 120}" height="150" font-family="ui-monospace, monospace" font-size="15" text-anchor="middle">${colors.map(({ color }, index) => `<rect x="${index * 120}" width="120" height="150" fill="${hexOf(color)}"/><text x="${index * 120 + 60}" y="130" fill="${luma(...color) > 140 ? '#111' : '#fff'}">${hexOf(color)}</text>`).join('')}</svg>`;
    return { files: [{ name: 'palette.svg', blob: new Blob([svg], { type: 'image/svg+xml' }) }], rows: colors.map(({ color, share }) => [context.num(share * 100, 1) + '%', `${hexOf(color)}   rgb(${color.join(', ')})`]) };
  } },
  { id: 'image-to-ascii-art', accept: imageTypes, hint: pictureHint, fields: [range('width', ['Width', 'Chiều rộng'], 100, 20, 300, ['characters', 'ký tự']), select('ramp', ['Characters', 'Bộ ký tự'], [['standard', ['Standard', 'Chuẩn']], ['detailed', ['Detailed', 'Chi tiết']], ['blocks', ['Blocks', 'Khối']]]), check('dark', ['For a dark background', 'Dùng trên nền tối'])], async run([file], values) {
    // Characters are about twice as tall as they are wide.
    const image = await loadImage(file), width = Number(values.width), height = Math.max(1, Math.round(width * image.naturalHeight / image.naturalWidth / 2)), canvas = scaled(image, width, Math.min(1000, height), 'fill', '#ffffff'), { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height), ramp = ramps[values.ramp];
    const lines = Array.from({ length: canvas.height }, (_, y) => Array.from({ length: width }, (_, x) => { const at = (y * width + x) * 4, light = luma(data[at], data[at + 1], data[at + 2]) / 255; return ramp[Math.round((values.dark === '1' ? light : 1 - light) * (ramp.length - 1))]; }).join('').trimEnd());
    return { text: lines.join('\n'), textFile: { name: 'ascii-art.txt', type: 'text/plain' }, note: ['Show it in a monospaced font.', 'Hãy hiển thị bằng phông chữ đơn cách.'] };
  } },
];
