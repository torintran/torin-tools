import type { FileContext, FileMode } from '../../shared/file-tool/types.ts';
import { InputError, type Values } from '../../shared/quick-tool/types.ts';
import { check, clearOutput, color, output, outputFormat, paint, pictureHint, quality, range, select } from '../../shared/image/fields.ts';
import { drawFile, each, encode, imageTypes, makeCanvas, saved } from '../../shared/image/files.ts';
import { contentBox } from '../../shared/image/filters.ts';

type Drawn = Awaited<ReturnType<typeof drawFile>>;
/** One picture in, one changed picture out. */
const change = (suffix: string, work: (drawn: Drawn, values: Values, context: FileContext) => HTMLCanvasElement) => async (files: readonly File[], values: Values, context: FileContext) => ({ files: await each(files, context, async (file) => {
  const canvas = work(await drawFile(file), values, context), format = outputFormat(values, file);
  return saved(file, suffix, format, await encode(canvas, format, Number(values.quality || 90), paint(values.background ?? '#ffffff')), canvas);
}) });
function part({ canvas }: Drawn, left: number, top: number, width: number, height: number) {
  const made = makeCanvas(width, height);
  made.pen.drawImage(canvas, -Math.round(left), -Math.round(top));
  return made;
}
function rounded(drawn: Drawn, radius: number) {
  const made = makeCanvas(drawn.width, drawn.height);
  made.pen.roundRect(0, 0, made.width, made.height, radius);
  made.pen.clip();
  made.pen.drawImage(drawn.canvas, 0, 0);
  return made.canvas;
}
const background = color('background', ['Background', 'Màu nền'], '#ffffff');

export const modes: readonly FileMode[] = [
  { id: 'image-cropper', accept: imageTypes, hint: pictureHint, region: 'one', aspect: 'shape', fields: [select('shape', ['Shape', 'Tỉ lệ'], [['free', ['Free', 'Tự do']], ['1:1', '1:1'], ['4:3', '4:3'], ['3:2', '3:2'], ['16:9', '16:9'], ['3:4', '3:4'], ['4:5', '4:5'], ['2:3', '2:3'], ['9:16', '9:16'], ['35:45', ['35:45 (passport photo)', '35:45 (ảnh hộ chiếu)']]]), output, quality],
    run: change('-cropped', (drawn, _, { regions: [area] }) => area ? part(drawn, area.x * drawn.width, area.y * drawn.height, area.width * drawn.width, area.height * drawn.height).canvas : drawn.canvas) },
  { id: 'rotate-image', accept: imageTypes, max: 50, hint: pictureHint, fields: [select('turn', ['Turn', 'Xoay'], [['90', ['90° clockwise', '90° theo chiều kim đồng hồ']], ['180', '180°'], ['270', ['90° counterclockwise', '90° ngược chiều kim đồng hồ']], ['0', ['Only by the angle below', 'Chỉ theo góc bên dưới']]]), range('angle', ['Fine angle', 'Góc tinh chỉnh'], 0, -45, 45, '°'), background, output, quality],
    run: change('-rotated', (drawn, values) => {
      const degrees = Number(values.turn) + Number(values.angle), angle = degrees * Math.PI / 180, square = degrees % 90 === 0, sin = square ? Math.abs(Math.round(Math.sin(angle))) : Math.abs(Math.sin(angle)), cos = square ? Math.abs(Math.round(Math.cos(angle))) : Math.abs(Math.cos(angle));
      const made = makeCanvas(drawn.width * cos + drawn.height * sin, drawn.width * sin + drawn.height * cos);
      if (!square) { made.pen.fillStyle = paint(values.background); made.pen.fillRect(0, 0, made.width, made.height); }
      made.pen.translate(made.width / 2, made.height / 2); made.pen.rotate(angle);
      made.pen.drawImage(drawn.canvas, -drawn.width / 2, -drawn.height / 2);
      return made.canvas;
    }) },
  { id: 'flip-image', accept: imageTypes, max: 50, hint: pictureHint, fields: [select('way', ['Direction', 'Hướng'], [['x', ['Left to right (mirror)', 'Trái sang phải (soi gương)']], ['y', ['Upside down', 'Trên xuống dưới']], ['xy', ['Both', 'Cả hai']]]), output, quality],
    run: change('-flipped', (drawn, { way }) => { const made = makeCanvas(drawn.width, drawn.height), x = way.includes('x'), y = way.includes('y'); made.pen.translate(x ? made.width : 0, y ? made.height : 0); made.pen.scale(x ? -1 : 1, y ? -1 : 1); made.pen.drawImage(drawn.canvas, 0, 0); return made.canvas; }) },
  { id: 'circle-crop-image', accept: imageTypes, hint: pictureHint, region: 'one', aspect: 'shape', fields: [select('shape', ['Shape', 'Hình dạng'], [['1:1', ['Circle', 'Hình tròn']], ['free', ['Oval', 'Hình bầu dục']]]), range('border', ['Border', 'Viền'], 0, 0, 20, '%'), color('ink', ['Border color', 'Màu viền'], '#3f8f78'), clearOutput],
    run: change('-circle', (drawn, values, { regions: [area] }) => {
      const side = Math.min(drawn.width, drawn.height), box = area ? [area.x * drawn.width, area.y * drawn.height, area.width * drawn.width, area.height * drawn.height] : [(drawn.width - side) / 2, (drawn.height - side) / 2, side, side], source = part(drawn, box[0], box[1], box[2], box[3]), made = makeCanvas(source.width, source.height), line = Number(values.border) / 200 * Math.min(made.width, made.height);
      made.pen.ellipse(made.width / 2, made.height / 2, made.width / 2, made.height / 2, 0, 0, Math.PI * 2); made.pen.clip();
      made.pen.drawImage(source.canvas, 0, 0);
      if (line) { made.pen.lineWidth = line * 2; made.pen.strokeStyle = paint(values.ink); made.pen.stroke(); }
      return made.canvas;
    }) },
  { id: 'round-image-corners', accept: imageTypes, max: 50, hint: pictureHint, fields: [range('radius', ['Corner radius', 'Bo góc'], 12, 0, 50, '%'), clearOutput], run: change('-rounded', (drawn, values) => rounded(drawn, Number(values.radius) / 100 * Math.min(drawn.width, drawn.height))) },
  { id: 'add-border-to-image', accept: imageTypes, max: 50, hint: pictureHint, fields: [range('border', ['Border', 'Viền'], 5, 0, 40, '%'), color('ink', ['Border color', 'Màu viền'], '#ffffff'), check('polaroid', ['Wider at the bottom, like an instant photo', 'Rộng hơn ở dưới, như ảnh chụp lấy liền']), output, quality],
    run: change('-border', (drawn, values) => { const line = Math.round(Number(values.border) / 100 * Math.min(drawn.width, drawn.height)), made = makeCanvas(drawn.width + line * 2, drawn.height + line * (values.polaroid === '1' ? 5 : 2)); made.pen.fillStyle = paint(values.ink); made.pen.fillRect(0, 0, made.width, made.height); made.pen.drawImage(drawn.canvas, line, line); return made.canvas; }) },
  { id: 'square-image', accept: imageTypes, max: 50, hint: pictureHint, fields: [select('fill', ['Fill the sides with', 'Lấp hai bên bằng'], [['color', ['A color', 'Một màu']], ['blur', ['The blurred picture', 'Chính ảnh làm mờ']], ['clear', ['Nothing (transparent)', 'Để trong suốt']]]), background, output, quality],
    run: change('-square', (drawn, values) => {
      const side = Math.max(drawn.width, drawn.height), made = makeCanvas(side, side);
      if (values.fill === 'color') { made.pen.fillStyle = paint(values.background); made.pen.fillRect(0, 0, side, side); }
      if (values.fill === 'blur') { const scale = side / Math.min(drawn.width, drawn.height) * 1.1, tiny = makeCanvas(24, 24); tiny.pen.drawImage(drawn.canvas, (24 - drawn.width * scale * 24 / side) / 2, (24 - drawn.height * scale * 24 / side) / 2, drawn.width * scale * 24 / side, drawn.height * scale * 24 / side); made.pen.drawImage(tiny.canvas, 1, 1, 22, 22, 0, 0, side, side); }
      made.pen.drawImage(drawn.canvas, (side - drawn.width) / 2, (side - drawn.height) / 2);
      return made.canvas;
    }) },
  { id: 'trim-image', accept: imageTypes, max: 50, hint: pictureHint, fields: [range('tolerance', ['Tolerance', 'Độ dung sai'], 5, 0, 50, '%'), range('margin', ['Margin to keep', 'Lề giữ lại'], 0, 0, 100, 'px'), output, quality],
    run: change('-trimmed', (drawn, values) => {
      const box = contentBox(drawn.pen.getImageData(0, 0, drawn.width, drawn.height), Number(values.tolerance)), margin = Number(values.margin);
      if (!box) throw new InputError('The picture is one flat color, so nothing would be left.', 'Ảnh chỉ có một màu nên cắt xong sẽ không còn gì.');
      const left = Math.max(0, box.left - margin), top = Math.max(0, box.top - margin);
      return part(drawn, left, top, Math.min(drawn.width, box.left + box.width + margin) - left, Math.min(drawn.height, box.top + box.height + margin) - top).canvas;
    }) },
];
