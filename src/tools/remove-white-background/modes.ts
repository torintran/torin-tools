import type { FileMode } from '../../shared/file-tool/types.ts';
import { check, clearOutput, color, paint, pictureHint, range } from '../../shared/image/fields.ts';
import { drawFile, each, encode, imageTypes, makeCanvas, saved, type Format } from '../../shared/image/files.ts';
import { filterCanvas } from '../../shared/image/filter-canvas.ts';
import { contentBox, luma, parseHex } from '../../shared/image/filters.ts';

export const modes: readonly FileMode[] = [
  { id: 'remove-white-background', accept: imageTypes, max: 50, hint: pictureHint, fields: [color('color', ['Background color', 'Màu nền cần xóa'], '#ffffff'), range('tolerance', ['Tolerance', 'Độ dung sai'], 8, 0, 60, '%'), range('soft', ['Soft edge', 'Làm mềm mép'], 6, 0, 40, '%'), check('edges', ['Only the area joined to the edge, so white inside the subject stays', 'Chỉ xóa vùng nối với mép ảnh, giữ phần trắng bên trong'], true), clearOutput], run: async (files, values, context) => ({ files: await each(files, context, async (file) => {
    const drawn = await drawFile(file), key = { a: parseHex(paint(values.color)), amount: Number(values.tolerance), second: Number(values.soft) };
    await filterCanvas(drawn, [values.edges === '1' ? ['keyEdges', key] : ['keyOut', key]]);
    return saved(file, '-transparent', values.format as Format, await encode(drawn.canvas, values.format as Format, 95), drawn);
  }), note: ['This works on a plain background, by color. It does not recognize people or objects.', 'Công cụ xóa theo màu, hợp với nền trơn. Công cụ không nhận diện người hay đồ vật.'] }) },
  { id: 'green-screen-remover', accept: imageTypes, max: 50, hint: pictureHint, fields: [color('color', ['Screen color', 'Màu phông'], '#00b140'), range('tolerance', ['Tolerance', 'Độ dung sai'], 28, 0, 80, '%'), range('soft', ['Soft edge', 'Làm mềm mép'], 12, 0, 60, '%'), clearOutput], run: async (files, values, context) => ({ files: await each(files, context, async (file) => {
    const drawn = await drawFile(file);
    await filterCanvas(drawn, [['keyOut', { a: parseHex(paint(values.color)), amount: Number(values.tolerance), second: Number(values.soft) }]]);
    return saved(file, '-cutout', values.format as Format, await encode(drawn.canvas, values.format as Format, 95), drawn);
  }), note: ['Pick the exact screen color with the eyedropper in the color field, where your browser has one.', 'Dùng ống hút màu trong ô màu để lấy đúng màu phông, nếu trình duyệt hỗ trợ.'] }) },
  { id: 'signature-extractor', accept: imageTypes, hint: ['A photo or scan of a signature on white paper.', 'Ảnh chụp hoặc quét chữ ký trên giấy trắng.'], region: 'one', fields: [range('threshold', ['Paper brightness', 'Độ sáng của giấy'], 60, 20, 95, '%'), color('ink', ['Ink color', 'Màu mực'], '#14242b'), check('keep', ['Keep the original ink color', 'Giữ màu mực gốc'])], async run([file], values, { regions: [area] }) {
    const drawn = await drawFile(file), box = area ?? { x: 0, y: 0, width: 1, height: 1 }, made = makeCanvas(box.width * drawn.width, box.height * drawn.height), ink = parseHex(paint(values.ink));
    made.pen.drawImage(drawn.canvas, -box.x * drawn.width, -box.y * drawn.height);
    const image = made.pen.getImageData(0, 0, made.width, made.height), { data } = image, paper = Number(values.threshold) / 100 * 255;
    for (let at = 0; at < data.length; at += 4) {
      const alpha = Math.min(1, Math.max(0, (paper - luma(data[at], data[at + 1], data[at + 2])) / (paper * .35)));
      if (values.keep !== '1') [data[at], data[at + 1], data[at + 2]] = ink;
      data[at + 3] *= alpha;
    }
    made.pen.putImageData(image, 0, 0);
    data[3] = 0;
    const content = contentBox(image, 0);
    if (!content) return { note: ['No ink found. Raise the paper brightness.', 'Không thấy nét mực. Hãy tăng độ sáng của giấy.'] };
    const trimmed = makeCanvas(content.width + 16, content.height + 16);
    trimmed.pen.drawImage(made.canvas, 8 - content.left, 8 - content.top);
    return { files: [saved(file, '-signature', 'png', await encode(trimmed.canvas, 'png'), trimmed)] };
  } },
];
