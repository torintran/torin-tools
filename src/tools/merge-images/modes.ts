import type { FileMode } from '../../shared/file-tool/types.ts';
import { InputError } from '../../shared/quick-tool/types.ts';
import { color, output, outputFormat, paint, pictureHint, quality, range, select, check } from '../../shared/image/fields.ts';
import { drawFile, each, encode, imageTypes, loadImage, makeCanvas, scaled, stem, extension, type Format } from '../../shared/image/files.ts';

const gap = range('gap', ['Gap', 'Khoảng cách'], 0, 0, 100, 'px'), background = color('background', ['Background', 'Màu nền'], '#ffffff');
const format = select('format', ['Save as', 'Lưu dạng'], [['png', 'PNG'], ['jpeg', 'JPG'], ['webp', 'WebP']]);
async function result(name: string, canvas: HTMLCanvasElement, values: Readonly<Record<string, string>>) {
  const type = (values.format || 'png') as Format;
  return { name: `${name}.${extension[type]}`, blob: await encode(canvas, type, Number(values.quality || 92), paint(values.background ?? '#ffffff')), detail: `${canvas.width} × ${canvas.height} px` };
}
/** How many rows at the end of one screenshot repeat at the start of the next. */
export function overlap(a: { data: Uint8ClampedArray; width: number; height: number }, b: { data: Uint8ClampedArray; width: number; height: number }) {
  // A short fingerprint of each row, from 32 points across it.
  const rows = ({ data, width, height }: typeof a) => Array.from({ length: height }, (_, y) => Array.from({ length: 32 }, (_, index) => { const at = (y * width + Math.floor((index + .5) * width / 32)) * 4; return data[at] + data[at + 1] + data[at + 2]; }));
  const first = rows(a), second = rows(b), limit = Math.min(first.length, second.length);
  const flat = (row: readonly number[]) => row.every((value) => Math.abs(value - row[0]) < 12);
  for (let size = limit; size >= 12; size--) {
    let detailed = 0, same = true;
    for (let y = 0; y < size && same; y++) { const top = second[y], bottom = first[first.length - size + y]; let miss = 0; for (let index = 0; index < 32; index++) if (Math.abs(top[index] - bottom[index]) > 24) miss++; if (miss > 2) same = false; else if (!flat(top)) detailed++; }
    if (same && detailed >= 6) return size;
  }
  return 0;
}

export const modes: readonly FileMode[] = [
  { id: 'merge-images', accept: imageTypes, min: 2, max: 30, ordered: true, hint: pictureHint, fields: [select('way', ['Direction', 'Hướng'], [['row', ['Side by side', 'Cạnh nhau']], ['column', ['One below the other', 'Chồng dọc']]]), select('fit', ['Different sizes', 'Khi khác kích thước'], [['match', ['Scale to match', 'Chỉnh cho bằng nhau']], ['keep', ['Keep and center', 'Giữ nguyên và căn giữa']]]), gap, background, format, quality], async run(files, values, context) {
    const images = await each(files, context, loadImage), row = values.way === 'row', space = Number(values.gap);
    const side = Math.min(...images.map((image) => row ? image.naturalHeight : image.naturalWidth));
    const boxes = images.map((image) => { const scale = values.fit === 'match' ? side / (row ? image.naturalHeight : image.naturalWidth) : 1; return { image, width: Math.round(image.naturalWidth * scale), height: Math.round(image.naturalHeight * scale) }; });
    const along = boxes.reduce((sum, box) => sum + (row ? box.width : box.height), space * (boxes.length - 1)), across = Math.max(...boxes.map((box) => row ? box.height : box.width)), made = makeCanvas(row ? along : across, row ? across : along);
    made.pen.fillStyle = paint(values.background); made.pen.fillRect(0, 0, made.width, made.height);
    let at = 0;
    for (const { image, width, height } of boxes) { made.pen.drawImage(scaled(image, width, height), row ? at : (across - width) / 2, row ? (across - height) / 2 : at); at += (row ? width : height) + space; }
    return { files: [await result('merged', made.canvas, values)] };
  } },
  { id: 'split-image', accept: imageTypes, hint: pictureHint, fields: [range('columns', ['Columns', 'Số cột'], 3, 1, 20), range('rows', ['Rows', 'Số hàng'], 3, 1, 20), output], async run([file], values, context) {
    const { canvas, width, height } = await drawFile(file), columns = Number(values.columns), rows = Number(values.rows), type = outputFormat(values, file);
    if (columns > width || rows > height) throw new InputError('The picture is too small for that many parts.', 'Ảnh quá nhỏ để chia thành từng đó phần.');
    const files = [];
    for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
      const [left, right, top, bottom] = [Math.round(column * width / columns), Math.round((column + 1) * width / columns), Math.round(row * height / rows), Math.round((row + 1) * height / rows)], made = makeCanvas(right - left, bottom - top);
      made.pen.drawImage(canvas, -left, -top);
      files.push({ ...await result(`${stem(file.name)}-${row + 1}-${column + 1}`, made.canvas, { format: type }) });
      context.check();
    }
    return { files, note: ['Names hold the row, then the column.', 'Tên tệp ghi số hàng rồi đến số cột.'] };
  } },
  { id: 'contact-sheet-maker', accept: imageTypes, min: 2, max: 100, ordered: true, hint: pictureHint, fields: [range('columns', ['Columns', 'Số cột'], 4, 1, 12), range('cell', ['Picture size', 'Cỡ mỗi ảnh'], 320, 80, 800, 'px'), range('gap', ['Gap', 'Khoảng cách'], 16, 0, 80, 'px'), check('names', ['Show file names', 'Hiện tên tệp'], true), check('crop', ['Cut to squares', 'Cắt thành ô vuông']), background, format], async run(files, values, context) {
    const cell = Number(values.cell), space = Number(values.gap), columns = Math.min(files.length, Number(values.columns)), label = values.names === '1' ? Math.max(22, cell * .1) : 0, rows = Math.ceil(files.length / columns);
    const made = makeCanvas(columns * (cell + space) + space, rows * (cell + label + space) + space), { pen } = made;
    pen.fillStyle = paint(values.background); pen.fillRect(0, 0, made.width, made.height);
    const [r, g, b] = [1, 3, 5].map((at) => parseInt((paint(values.background) + '000000').slice(at, at + 2), 16)); 
    pen.fillStyle = r * .3 + g * .6 + b * .1 > 140 ? '#14242b' : '#ffffff'; pen.font = `${label * .55}px system-ui, sans-serif`; pen.textAlign = 'center'; pen.textBaseline = 'middle';
    await each(files, context, async (file, index) => {
      const image = await loadImage(file), left = space + index % columns * (cell + space), top = space + Math.floor(index / columns) * (cell + label + space), scale = Math.min(cell / image.naturalWidth, cell / image.naturalHeight, 1);
      const picture = values.crop === '1' ? scaled(image, cell, cell, 'cover') : scaled(image, image.naturalWidth * scale, image.naturalHeight * scale);
      pen.drawImage(picture, left + (cell - picture.width) / 2, top + (cell - picture.height) / 2);
      if (label) { let name = file.name; while (name.length > 4 && pen.measureText(name).width > cell) name = name.slice(0, -2).replace(/…?$/, '…'); pen.fillText(name, left + cell / 2, top + cell + label / 2); }
    });
    return { files: [await result('contact-sheet', made.canvas, values)] };
  } },
  { id: 'sprite-sheet-generator', accept: imageTypes, min: 2, max: 200, ordered: true, hint: pictureHint, fields: [range('columns', ['Columns', 'Số cột'], 8, 1, 32), range('gap', ['Gap', 'Khoảng cách'], 0, 0, 32, 'px'), { id: 'prefix', kind: 'text', label: ['CSS class', 'Class CSS'], initial: 'sprite' }], async run(files, values, context) {
    const images = await each(files, context, loadImage), width = Math.max(...images.map((image) => image.naturalWidth)), height = Math.max(...images.map((image) => image.naturalHeight)), space = Number(values.gap), columns = Math.min(images.length, Number(values.columns)), rows = Math.ceil(images.length / columns);
    const made = makeCanvas(columns * (width + space) - space, rows * (height + space) - space), name = values.prefix.trim().replace(/[^\w-]+/g, '-').replace(/^(\d)/, '_$1');
    const css = [`.${name} {\n  display: inline-block;\n  background: url("sprite.png") no-repeat;\n}`], used = new Set<string>();
    images.forEach((image, index) => {
      const left = index % columns * (width + space), top = Math.floor(index / columns) * (height + space);
      made.pen.drawImage(image, left, top);
      let key = stem(files[index].name).toLowerCase().replace(/[^\p{L}\p{N}_-]+/gu, '-');
      while (used.has(key)) key += '-2';
      used.add(key);
      css.push(`.${name}-${key} {\n  width: ${image.naturalWidth}px;\n  height: ${image.naturalHeight}px;\n  background-position: ${left ? -left + 'px' : 0} ${top ? -top + 'px' : 0};\n}`);
    });
    return { files: [await result('sprite', made.canvas, { format: 'png' })], text: css.join('\n'), textFile: { name: 'sprite.css', type: 'text/css' } };
  } },
  { id: 'stitch-screenshots', accept: imageTypes, min: 2, max: 30, ordered: true, hint: ['Add screenshots from top to bottom, each repeating a little of the one before.', 'Thêm ảnh màn hình từ trên xuống, mỗi ảnh lặp lại một phần ảnh trước.'], fields: [check('auto', ['Find and remove the repeated part', 'Tự tìm và bỏ phần lặp lại'], true), format], async run(files, values, context) {
    const drawn = await each(files, context, drawFile), width = drawn[0].width;
    if (drawn.some((item) => item.width !== width)) throw new InputError('All screenshots must have the same width.', 'Các ảnh màn hình phải có cùng chiều rộng.');
    const cuts = drawn.map((item, index) => index && values.auto === '1' ? overlap(drawn[index - 1].pen.getImageData(0, 0, width, drawn[index - 1].height), item.pen.getImageData(0, 0, width, item.height)) : 0);
    const made = makeCanvas(width, drawn.reduce((sum, item, index) => sum + item.height - cuts[index], 0));
    let at = 0;
    drawn.forEach((item, index) => { made.pen.drawImage(item.canvas, 0, at - cuts[index]); at += item.height - cuts[index]; });
    const missed = cuts.filter((cut, index) => index && !cut).length;
    return { files: [await result('stitched', made.canvas, values)], note: values.auto === '1' && missed ? [`No repeated part was found at ${missed} join(s), so those pictures are placed end to end. Bars that stay on screen can hide it: crop them first.`, `Không tìm thấy phần lặp ở ${missed} chỗ nối nên ảnh được đặt nối tiếp. Thanh cố định trên màn hình có thể gây ra điều này: hãy cắt bỏ trước.`] : undefined };
  } },
];
