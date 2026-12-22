import type { FileMode, OutputFile } from '../../shared/file-tool/types.ts';
import { check, color, number, paint, range, select } from '../../shared/image/fields.ts';
import { encode, extension, makeCanvas, stem, type Format } from '../../shared/image/files.ts';
import { writeGif } from '../../shared/image/gif.ts';
import { videoTypes } from '../../shared/media/media.ts';
import { formatTime, parsePart } from '../../shared/media/time.ts';
import { videoHint } from '../../shared/media/video.ts';
import { InputError, type Field } from '../../shared/quick-tool/types.ts';
import { moments, openFrames, visit } from './frames.ts';

const part: readonly Field[] = [{ id: 'start', kind: 'text', label: ['Start', 'Bắt đầu'], placeholder: '0:00', optional: true }, { id: 'end', kind: 'text', label: ['End', 'Kết thúc'], placeholder: ['End of file', 'Cuối tệp'], optional: true }];
const base = { accept: videoTypes, hint: videoHint } as const, picture = select('format', ['Save as', 'Lưu dạng'], [['jpeg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']]);
const clock = (seconds: number) => formatTime(seconds).replace(/:/g, '-');
export const modes: readonly FileMode[] = [
  { ...base, id: 'video-to-images', player: 'part', action: ['Get pictures', 'Lấy hình'], fields: [select('how', ['Take', 'Lấy'], [['every', ['One picture every', 'Một hình mỗi']], ['count', ['This many, evenly spread', 'Số hình, chia đều']], ['one', ['One, at the start time', 'Một hình tại điểm bắt đầu']]]), number('every', ['Every', 'Mỗi'], '1', .02, 3600, ['s', 'giây']), number('count', ['Pictures', 'Số hình'], '10', 1, 500, ''), ...part, picture], run: async ([file], values, context) => {
    const { input, sink, duration, first } = await openFrames(file);
    try {
      const { from, to } = parsePart(values.start, values.end, duration), times = (values.how === 'one' ? [from] : values.how === 'count' ? moments(from, to, (to - from) / Math.floor(Number(values.count))) : moments(from, to, Number(values.every))).map((time) => Math.max(first, time)), files: OutputFile[] = [], format = values.format as Format;
      if (times.length > 500) throw new InputError(`That is ${times.length} pictures. The most is 500 at a time.`, `Như vậy là ${times.length} hình. Tối đa 500 hình mỗi lần.`);
      await visit(sink, times, context, async ({ canvas }, index) => { const made = makeCanvas(canvas.width, canvas.height); made.pen.drawImage(canvas, 0, 0); files.push({ name: `${stem(file.name)}-${clock(times[index])}.${extension[format]}`, blob: await encode(made.canvas, format, 92), detail: `${formatTime(times[index])} · ${canvas.width} × ${canvas.height} px` }); });
      return { files };
    } finally { input.dispose(); }
  } },
  { ...base, id: 'video-thumbnail-generator', action: ['Make sheet', 'Tạo ảnh'], fields: [range('columns', ['Columns', 'Số cột'], 4, 1, 10), range('rows', ['Rows', 'Số hàng'], 4, 1, 20), number('width', ['Sheet width', 'Chiều rộng ảnh'], '1600', 200, 8000), range('gap', ['Gap', 'Khoảng cách'], 8, 0, 60, 'px'), color('back', ['Background', 'Màu nền'], '#ffffff'), picture, check('times', ['Show the time on each picture', 'Hiện thời gian trên từng hình'], true)], run: async ([file], values, context) => {
    const columns = Number(values.columns), rows = Number(values.rows), gap = Number(values.gap), total = Math.round(Number(values.width)), width = Math.floor((total - gap * (columns + 1)) / columns);
    if (width < 16) throw new InputError('The pictures would be too small. Use fewer columns or a wider sheet.', 'Hình sẽ quá nhỏ. Hãy giảm số cột hoặc tăng chiều rộng.');
    const { input, sink, duration, first, width: w, height: h } = await openFrames(file, { width, poolSize: 1 });
    try {
      const height = Math.round(width * h / w), { canvas, pen } = makeCanvas(total, rows * (height + gap) + gap), step = duration / (columns * rows), times = moments(0, duration, step).slice(0, columns * rows).map((time) => Math.max(first, time + step / 2)), size = Math.max(11, Math.round(width / 16));
      pen.fillStyle = paint(values.back); pen.fillRect(0, 0, canvas.width, canvas.height); pen.font = `600 ${size}px system-ui, sans-serif`; pen.textBaseline = 'middle';
      await visit(sink, times, context, ({ canvas: frame }, index) => {
        const x = gap + index % columns * (width + gap), y = gap + Math.floor(index / columns) * (height + gap);
        pen.drawImage(frame, x, y, width, height);
        if (values.times === '1') { const label = formatTime(Math.floor(times[index])), long = pen.measureText(label).width + size; pen.fillStyle = 'rgba(0,0,0,.65)'; pen.fillRect(x + width - long, y + height - size * 1.6, long, size * 1.6); pen.fillStyle = '#fff'; pen.fillText(label, x + width - long + size / 2, y + height - size * .78); }
      });
      const format = values.format as Format;
      return { files: [{ name: `${stem(file.name)}-sheet.${extension[format]}`, blob: await encode(canvas, format, 90), detail: `${canvas.width} × ${canvas.height} px` }] };
    } finally { input.dispose(); }
  } },
  { ...base, id: 'video-to-gif', player: 'part', action: ['Make GIF', 'Tạo GIF'], fields: [...part, number('width', ['Width', 'Chiều rộng'], '480', 32, 1280), range('fps', ['Pictures a second', 'Số hình mỗi giây'], 12, 2, 30), select('speed', ['Speed', 'Tốc độ'], [['1', '1×'], ['1.5', '1.5×'], ['2', '2×'], ['0.5', '0.5×']]), check('smooth', ['Smooth gradients (larger file)', 'Chuyển màu mịn (tệp lớn hơn)'], true)], run: async ([file], values, context) => {
    const { input, sink, duration, first, width: w, height: h } = await openFrames(file, { width: Math.round(Number(values.width)), poolSize: 1 });
    try {
      const { from, to } = parsePart(values.start, values.end, duration), speed = Number(values.speed), fps = Number(values.fps), times = moments(from, to, speed / fps).map((time) => Math.max(first, time)), width = Math.round(Number(values.width)), height = Math.round(width * h / w);
      if (times.length > 600 || times.length * width * height > 150_000_000) throw new InputError('This part is too long for a GIF of this size. Choose a shorter part, a smaller width or fewer pictures a second.', 'Đoạn này quá dài so với kích thước GIF. Hãy chọn đoạn ngắn hơn, giảm chiều rộng hoặc số hình mỗi giây.');
      const { pen } = makeCanvas(width, height), frames: { data: Uint8ClampedArray; delay: number }[] = [], half = { check: context.check, progress: (share: number) => context.progress(share / 3) };
      await visit(sink, times, half, ({ canvas }) => { pen.drawImage(canvas, 0, 0, width, height); frames.push({ data: pen.getImageData(0, 0, width, height).data, delay: Math.round(100 / fps) * 10 }); });
      const blob = await writeGif({ width, height, frames }, true, { check: context.check, progress: (share) => context.progress(1 / 3 + share * 2 / 3) }, values.smooth === '1');
      return { files: [{ name: stem(file.name) + '.gif', blob, detail: `${width} × ${height} px · ${frames.length} ${context.t(['frames', 'khung hình'])}` }] };
    } finally { input.dispose(); }
  } },
];
