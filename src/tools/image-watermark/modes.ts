import type { FileMode } from '../../shared/file-tool/types.ts';
import { InputError, type Values } from '../../shared/quick-tool/types.ts';
import { check, color, output, outputFormat, paint, pictureHint, quality, range, select, text } from '../../shared/image/fields.ts';
import { drawFile, each, encode, imageTypes, loadImage, makeCanvas, saved } from '../../shared/image/files.ts';
import { fontFamily, fonts, wrap } from '../../shared/image/text.ts';

type Drawn = Awaited<ReturnType<typeof drawFile>>;
const place = select('place', ['Position', 'Vị trí'], [['br', ['Bottom right', 'Dưới phải']], ['bc', ['Bottom center', 'Dưới giữa']], ['bl', ['Bottom left', 'Dưới trái']], ['mc', ['Center', 'Chính giữa']], ['tr', ['Top right', 'Trên phải']], ['tc', ['Top center', 'Trên giữa']], ['tl', ['Top left', 'Trên trái']]]);
const font = select('font', ['Font', 'Phông chữ'], fonts.map(([id, label]) => [id, label])), size = range('size', ['Text size', 'Cỡ chữ'], 6, 1, 40, '%'), ink = color('ink', ['Text color', 'Màu chữ'], '#ffffff');
/** Top left corner of a box of the given size, 3% in from the edges. */
function corner({ width, height }: Drawn, spot: string, w: number, h: number) {
  const gap = Math.min(width, height) * .03;
  return [spot[1] === 'l' ? gap : spot[1] === 'r' ? width - w - gap : (width - w) / 2, spot[0] === 't' ? gap : spot[0] === 'b' ? height - h - gap : (height - h) / 2] as const;
}
function write(drawn: Drawn, words: string, spot: string, values: Values, outline = 0, bold = true) {
  const { pen, width, height } = drawn, pixels = Math.max(8, Number(values.size) / 100 * Math.min(width, height));
  pen.font = `${bold ? 700 : 400} ${pixels}px ${fontFamily(values.font)}`;
  pen.textBaseline = 'middle'; pen.textAlign = 'center'; pen.lineJoin = 'round';
  const lines = wrap(pen, words, width * .92), w = Math.max(...lines.map((line) => pen.measureText(line).width)), h = lines.length * pixels * 1.2, [left, top] = corner(drawn, spot, w, h);
  pen.fillStyle = paint(values.ink);
  lines.forEach((line, index) => {
    const at = [left + w / 2, top + (index + .5) * pixels * 1.2] as const;
    if (outline) { pen.lineWidth = pixels * outline; pen.strokeStyle = paint(values.edge ?? '#000000'); pen.strokeText(line, ...at); }
    pen.fillText(line, ...at);
  });
}
const draw = (suffix: string, work: (drawn: Drawn, values: Values) => HTMLCanvasElement | void): FileMode['run'] => async (files, values, context) => ({ files: await each(files, context, async (file) => {
  const drawn = await drawFile(file), canvas = work(drawn, values) ?? drawn.canvas, format = outputFormat(values, file);
  return saved(file, suffix, format, await encode(canvas, format, Number(values.quality)), canvas);
}) });

export const modes: readonly FileMode[] = [
  { id: 'image-watermark', accept: imageTypes, max: 100, hint: pictureHint, fields: [text('text', ['Watermark text', 'Chữ đóng dấu'], ['© 2026 Your name', '© 2026 Tên bạn']), select('layout', ['Layout', 'Bố cục'], [['once', ['Once', 'Một lần']], ['tile', ['Repeat over the whole picture', 'Lặp lại khắp ảnh']]]), place, size, range('opacity', ['Opacity', 'Độ đậm'], 45, 5, 100, '%'), ink, font, output, quality],
    run: draw('-watermark', (drawn, values) => {
      const { pen, width, height } = drawn;
      pen.globalAlpha = Number(values.opacity) / 100;
      pen.shadowColor = 'rgb(0 0 0 / 45%)'; pen.shadowBlur = Math.min(width, height) * .004;
      if (values.layout === 'once') { write(drawn, values.text, values.place, values); return; }
      const pixels = Math.max(8, Number(values.size) / 100 * Math.min(width, height)), reach = Math.hypot(width, height);
      pen.font = `700 ${pixels}px ${fontFamily(values.font)}`; pen.fillStyle = paint(values.ink); pen.textBaseline = 'middle';
      const stepX = pen.measureText(values.text).width + pixels * 2, stepY = pixels * 3.5;
      if (reach / stepX * (reach / stepY) > 20_000) throw new InputError('Use larger or longer text for the repeated layout.', 'Hãy dùng chữ to hoặc dài hơn cho bố cục lặp.');
      pen.translate(width / 2, height / 2); pen.rotate(-Math.PI / 6);
      let row = 0;
      for (let y = -reach / 2; y < reach / 2; y += stepY, row++) for (let x = -reach / 2 - (row % 2) * stepX / 2; x < reach / 2; x += stepX) pen.fillText(values.text, x, y);
    }) },
  { id: 'add-logo-to-image', accept: imageTypes, max: 50, min: 2, ordered: true, hint: ['Add your logo first, then the pictures. A PNG or SVG with a transparent background works best.', 'Thêm logo trước, rồi đến các ảnh. Tốt nhất là PNG hoặc SVG nền trong suốt.'], fields: [place, range('size', ['Logo width', 'Chiều rộng logo'], 18, 2, 100, '%'), range('opacity', ['Opacity', 'Độ đậm'], 90, 5, 100, '%'), output, quality], async run([logo, ...pictures], values, context) {
    const mark = await loadImage(logo);
    return { note: [`The first file, “${logo.name}”, is used as the logo.`, `Tệp đầu tiên, “${logo.name}”, được dùng làm logo.`], files: await each(pictures, context, async (file) => {
      const drawn = await drawFile(file), scale = Math.min(Number(values.size) / 100 * drawn.width / mark.naturalWidth, drawn.height * .94 / mark.naturalHeight), w = mark.naturalWidth * scale, h = mark.naturalHeight * scale, format = outputFormat(values, file);
      drawn.pen.globalAlpha = Number(values.opacity) / 100;
      drawn.pen.drawImage(mark, ...corner(drawn, values.place, w, h), w, h);
      return saved(file, '-logo', format, await encode(drawn.canvas, format, Number(values.quality)), drawn);
    }) };
  } },
  { id: 'add-text-to-image', accept: imageTypes, max: 50, hint: pictureHint, fields: [{ id: 'text', kind: 'area', label: ['Text', 'Nội dung'], example: ['Your headline', 'Tiêu đề của bạn'] }, place, size, font, ink, color('edge', ['Outline color', 'Màu viền chữ'], '#14242b'), range('outline', ['Outline', 'Viền chữ'], 10, 0, 40, '%'), output, quality], run: draw('-text', (drawn, values) => write(drawn, values.text.trimEnd(), values.place, values, Number(values.outline) / 100)) },
  { id: 'add-caption-to-image', accept: imageTypes, max: 50, hint: pictureHint, fields: [{ id: 'text', kind: 'area', label: ['Caption', 'Chú thích'], example: ['Hanoi, spring 2026', 'Hà Nội, mùa xuân 2026'] }, select('side', ['Position', 'Vị trí'], [['bottom', ['Below the picture', 'Dưới ảnh']], ['top', ['Above the picture', 'Trên ảnh']]]), range('size', ['Text size', 'Cỡ chữ'], 4, 1, 15, '%'), font, color('ink', ['Text color', 'Màu chữ'], '#14242b'), color('background', ['Background', 'Màu nền'], '#ffffff'), output, quality],
    run: draw('-caption', (drawn, values) => {
      const pixels = Math.max(9, Number(values.size) / 100 * drawn.width), face = `600 ${pixels}px ${fontFamily(values.font)}`;
      drawn.pen.font = face;
      const lines = wrap(drawn.pen, values.text.trimEnd(), drawn.width * .92), band = Math.ceil((lines.length * 1.35 + 1) * pixels), made = makeCanvas(drawn.width, drawn.height + band), top = values.side === 'top';
      made.pen.fillStyle = paint(values.background); made.pen.fillRect(0, 0, made.width, made.height);
      made.pen.drawImage(drawn.canvas, 0, top ? band : 0);
      made.pen.font = face; made.pen.fillStyle = paint(values.ink); made.pen.textAlign = 'center'; made.pen.textBaseline = 'middle';
      lines.forEach((line, index) => made.pen.fillText(line, made.width / 2, (top ? 0 : drawn.height) + (.5 + (index + .5) * 1.35) * pixels));
      return made.canvas;
    }) },
  { id: 'meme-generator', accept: imageTypes, hint: pictureHint, fields: [text('top', ['Top text', 'Chữ trên'], ['When the tests pass', 'Khi test chạy qua'], true), text('bottom', ['Bottom text', 'Chữ dưới'], ['On the first try', 'Ngay lần đầu tiên'], true), range('size', ['Text size', 'Cỡ chữ'], 10, 3, 25, '%'), check('upper', ['Capital letters', 'Viết hoa'], true), output, quality], run: draw('-meme', (drawn, values) => {
    for (const [words, spot] of [[values.top, 'tc'], [values.bottom, 'bc']]) if (words?.trim()) write(drawn, values.upper === '1' ? words.toLocaleUpperCase() : words, spot, { ...values, font: 'impact', ink: '#ffffff' }, .16, false);
  }) },
];
