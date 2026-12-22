import type { FileMode } from '../../shared/file-tool/types.ts';
import { color, paint, pictureHint, range, select } from '../../shared/image/fields.ts';
import { drawFile, encode, imageTypes, makeCanvas } from '../../shared/image/files.ts';
import { luma, parseHex } from '../../shared/image/filters.ts';

export const modes: readonly FileMode[] = [
  { id: 'image-compare', accept: imageTypes, min: 2, max: 2, ordered: true, hint: pictureHint, fields: [select('view', ['Show', 'Hiển thị'], [['mark', ['Differences marked', 'Đánh dấu chỗ khác']], ['blend', ['Difference only', 'Chỉ phần khác nhau']], ['side', ['Side by side', 'Đặt cạnh nhau']]]), range('tolerance', ['Ignore differences up to', 'Bỏ qua khác biệt đến'], 4, 0, 50, '%'), color('mark', ['Mark color', 'Màu đánh dấu'], '#e03131')], async run([first, second], values, context) {
    const [a, b] = [await drawFile(first), await drawFile(second)], width = Math.max(a.width, b.width), height = Math.max(a.height, b.height), [left, right] = [a, b].map(({ canvas }) => { const made = makeCanvas(width, height); made.pen.drawImage(canvas, 0, 0); return made.pen.getImageData(0, 0, width, height); });
    const made = makeCanvas(width, height), image = made.pen.createImageData(width, height), limit = Number(values.tolerance) / 100 * 255, mark = parseHex(paint(values.mark));
    let count = 0;
    for (let at = 0; at < image.data.length; at += 4) {
      const gaps = [0, 1, 2, 3].map((channel) => Math.abs(left.data[at + channel] - right.data[at + channel])), changed = Math.max(...gaps) > limit;
      if (changed) count++;
      const gray = 160 + luma(left.data[at], left.data[at + 1], left.data[at + 2]) * .37;
      for (let channel = 0; channel < 3; channel++) image.data[at + channel] = values.view === 'blend' ? Math.max(gaps[channel], gaps[3]) : changed ? mark[channel] : gray;
      image.data[at + 3] = 255;
    }
    made.pen.putImageData(image, 0, 0);
    let result = made;
    if (values.view === 'side') { result = makeCanvas(width * 2 + 8, height); result.pen.drawImage(a.canvas, 0, 0); result.pen.drawImage(b.canvas, width + 8, 0); }
    return { rows: [[['Different pixels', 'Điểm ảnh khác nhau'], `${context.num(count / (width * height) * 100, count ? 3 : 0)}% (${context.num(count)})`], [['First picture', 'Ảnh thứ nhất'], `${a.width} × ${a.height} px`], [['Second picture', 'Ảnh thứ hai'], `${b.width} × ${b.height} px`]], files: [{ name: 'difference.png', blob: await encode(result.canvas, 'png'), detail: `${result.width} × ${result.height} px` }],
      note: a.width !== b.width || a.height !== b.height ? ['The pictures differ in size. They are lined up at the top left corner.', 'Hai ảnh khác kích thước và được căn theo góc trên bên trái.'] : undefined };
  } },
];
