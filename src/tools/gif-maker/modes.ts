import type { FileMode } from '../../shared/file-tool/types.ts';
import { InputError, type L } from '../../shared/quick-tool/types.ts';
import { check, color, number, paint, pictureHint, range, select } from '../../shared/image/fields.ts';
import { encode, imageTypes, loadImage, makeCanvas, scaled, stem } from '../../shared/image/files.ts';
import { readGif, writeGif } from '../../shared/image/gif.ts';

const gif = '.gif,image/gif', loop = check('loop', ['Repeat for ever', 'Lặp lại mãi'], true);
const note: L = ['Most browsers play frames shorter than 20 ms at 100 ms.', 'Đa số trình duyệt phát khung ngắn hơn 20 ms thành 100 ms.'];
export const modes: readonly FileMode[] = [
  { id: 'gif-maker', accept: imageTypes, min: 2, max: 200, ordered: true, hint: pictureHint, action: ['Make GIF', 'Tạo GIF'], fields: [range('delay', ['Time per picture', 'Thời gian mỗi ảnh'], 400, 20, 3000, 'ms', 10), number('width', ['Width', 'Chiều rộng'], '480', 16, 1600), select('fit', ['If the shape differs', 'Khi khác tỉ lệ'], [['contain', ['Fit and add a background', 'Vừa khung và thêm nền']], ['cover', ['Fill and cut the edges', 'Phủ kín và cắt mép']]]), color('background', ['Background', 'Màu nền'], '#ffffff'), loop, check('bounce', ['Play back and forth', 'Phát tới rồi lùi']), check('smooth', ['Smooth gradients (larger file)', 'Chuyển màu mịn (tệp lớn hơn)'], true)], async run(files, values, context) {
    const images = await Promise.all(files.map(loadImage)), width = Math.round(Number(values.width)), height = Math.max(1, Math.round(width * images[0].naturalHeight / images[0].naturalWidth));
    const frames = images.map((image) => ({ data: scaled(image, width, height, values.fit as 'cover', paint(values.background)).getContext('2d')!.getImageData(0, 0, width, height).data, delay: Number(values.delay) }));
    if (values.bounce === '1') frames.push(...frames.slice(1, -1).reverse());
    return { files: [{ name: 'animation.gif', blob: await writeGif({ width, height, frames }, values.loop === '1', context, values.smooth === '1'), detail: `${width} × ${height} px · ${context.t([`${frames.length} frames`, `${frames.length} khung`])}` }] };
  } },
  { id: 'gif-to-frames', accept: gif, fields: [select('format', ['Save as', 'Lưu dạng'], [['png', 'PNG'], ['jpeg', 'JPG']])], async run([file], values, context) {
    const { width, height, frames } = await readGif(file), files = [];
    for (const [index, { data, delay }] of frames.entries()) {
      const { canvas, pen } = makeCanvas(width, height);
      pen.putImageData(new ImageData(data as ImageDataArray, width, height), 0, 0);
      files.push({ name: `${stem(file.name)}-${String(index + 1).padStart(String(frames.length).length, '0')}.${values.format === 'png' ? 'png' : 'jpg'}`, blob: await encode(canvas, values.format as 'png', 92), detail: delay + ' ms' });
      context.progress(index / frames.length); context.check();
    }
    return { files, rows: [[['Frames', 'Số khung'], context.num(frames.length)], [['Size', 'Kích thước'], `${width} × ${height} px`], [['Length', 'Độ dài'], context.num(frames.reduce((sum, { delay }) => sum + delay, 0) / 1000, 2) + ' s']] };
  } },
  { id: 'reverse-gif', accept: gif, action: ['Reverse', 'Đảo ngược'], fields: [loop], async run([file], values, context) { const animation = await readGif(file); return { files: [{ name: stem(file.name) + '-reversed.gif', blob: await writeGif({ ...animation, frames: animation.frames.reverse() }, values.loop === '1', context), before: file.size }] }; } },
  { id: 'change-gif-speed', accept: gif, action: ['Change speed', 'Đổi tốc độ'], fields: [range('speed', ['Speed', 'Tốc độ'], 200, 10, 800, '%', 10), loop], async run([file], values, context) {
    const animation = await readGif(file);
    if (animation.frames.length < 2) throw new InputError('This GIF has only one frame.', 'GIF này chỉ có một khung.');
    return { files: [{ name: stem(file.name) + `-${values.speed}%.gif`.replace('%', 'pct'), blob: await writeGif({ ...animation, frames: animation.frames.map((frame) => ({ ...frame, delay: Math.max(20, Math.round(frame.delay * 10 / Number(values.speed)) * 10) })) }, values.loop === '1', context), before: file.size }], note };
  } },
];
