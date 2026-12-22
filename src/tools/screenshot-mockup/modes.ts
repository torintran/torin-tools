import type { FileMode } from '../../shared/file-tool/types.ts';
import type { Values } from '../../shared/quick-tool/types.ts';
import { check, clearOutput, color, paint, pictureHint, range, select } from '../../shared/image/fields.ts';
import { drawFile, each, encode, imageTypes, makeCanvas, saved, scaled, type Format } from '../../shared/image/files.ts';

type Drawn = Awaited<ReturnType<typeof drawFile>>;
const styles = { ocean: ['#103d35', '#3f8f78', '#9ed8c5'], sunset: ['#e07a5f', '#f2c14e'], dusk: ['#2b2d6e', '#a05bbd', '#f3a6b4'], mist: ['#dfe7ea', '#f7f5ef'], night: ['#0c1418', '#22343d'] } as const;
const backdrop = [select('style', ['Background', 'Nền'], [['ocean', ['Green', 'Xanh lục']], ['sunset', ['Sunset', 'Hoàng hôn']], ['dusk', ['Dusk', 'Chạng vạng']], ['mist', ['Light', 'Sáng']], ['night', ['Dark', 'Tối']], ['color', ['One color', 'Một màu']], ['none', ['Transparent', 'Trong suốt']]]), color('color', ['Color, for “One color”', 'Màu, khi chọn “Một màu”'], '#e4e9e3'), range('padding', ['Space around', 'Khoảng trống xung quanh'], 8, 0, 30, '%'), clearOutput];
/** Puts a framed picture on the chosen background with a soft shadow. */
function stage(framed: HTMLCanvasElement, values: Values) {
  const space = Math.round(Number(values.padding) / 100 * Math.max(framed.width, framed.height)), made = makeCanvas(framed.width + space * 2, framed.height + space * 2), { pen } = made;
  if (values.style !== 'none') {
    const colors = styles[values.style as keyof typeof styles], fill = pen.createLinearGradient(0, 0, made.width, made.height);
    colors?.forEach((stop, index) => fill.addColorStop(index / (colors.length - 1), stop));
    pen.fillStyle = colors ? fill : paint(values.color);
    pen.fillRect(0, 0, made.width, made.height);
  }
  pen.shadowColor = 'rgb(0 0 0 / 35%)'; pen.shadowBlur = space * .5; pen.shadowOffsetY = space * .18;
  pen.drawImage(framed, space, space);
  return made;
}
/** A window: title bar of `bar` pixels drawn by `top`, rounded corners. */
function windowed(drawn: Drawn, unit: number, bar: number, radius: number, top: (pen: CanvasRenderingContext2D, width: number) => void) {
  const made = makeCanvas(drawn.width, drawn.height + bar * unit), { pen } = made;
  pen.roundRect(0, 0, made.width, made.height, radius * unit); pen.clip();
  pen.drawImage(drawn.canvas, 0, bar * unit);
  pen.save(); pen.scale(unit, unit); top(pen, made.width / unit); pen.restore();
  return made.canvas;
}
const dots = (pen: CanvasRenderingContext2D, y: number) => ['#ff5f57', '#febc2e', '#28c840'].forEach((fill, index) => { pen.fillStyle = fill; pen.beginPath(); pen.arc(20 + index * 20, y, 6, 0, Math.PI * 2); pen.fill(); });
function label(pen: CanvasRenderingContext2D, words: string, x: number, y: number, width: number, fill: string, align: CanvasTextAlign = 'left') {
  pen.font = '13px system-ui, sans-serif'; pen.fillStyle = fill; pen.textAlign = align; pen.textBaseline = 'middle';
  pen.fillText(words, x, y, width);
}
const frame = (id: string, fields: FileMode['fields'], work: (drawn: Drawn, values: Values, unit: number) => HTMLCanvasElement): FileMode => ({ id, accept: imageTypes, max: 30, hint: pictureHint, fields: [...fields, ...backdrop], run: async (files, values, context) => ({ files: await each(files, context, async (file) => {
  const drawn = await drawFile(file), made = stage(work(drawn, values, Math.max(.5, drawn.width / 1200)), values);
  return saved(file, '-mockup', values.format as Format, await encode(made.canvas, values.format as Format, 95), made);
}) }) });
const dark = check('dark', ['Dark window', 'Cửa sổ tối']);
/** A device: the screenshot, cut to the screen's shape, inside a body with a bezel. */
function device(drawn: Drawn, ratio: number, bezel: number, radius: number, body: string) {
  const width = drawn.width, height = Math.round(width * ratio), edge = Math.round(width * bezel), made = makeCanvas(width + edge * 2, height + edge * 2), { pen } = made, round = width * radius;
  pen.fillStyle = body; pen.beginPath(); pen.roundRect(0, 0, made.width, made.height, round + edge); pen.fill();
  pen.save(); pen.beginPath(); pen.roundRect(edge, edge, width, height, round); pen.clip();
  pen.drawImage(scaled(drawn.canvas, width, height, 'cover', '#ffffff'), edge, edge); pen.restore();
  return { ...made, edge, screen: { width, height } };
}
export const modes: readonly FileMode[] = [
  frame('screenshot-mockup', [{ id: 'address', kind: 'text', label: ['Address', 'Địa chỉ'], initial: 'example.com', optional: true }, dark], (drawn, values, unit) => windowed(drawn, unit, 48, 12, (pen, width) => {
    const night = values.dark === '1';
    pen.fillStyle = night ? '#2a3238' : '#e9ecee'; pen.fillRect(0, 0, width, 48); dots(pen, 24);
    pen.fillStyle = night ? '#1b2126' : '#ffffff'; pen.beginPath(); pen.roundRect(90, 10, Math.max(20, width - 180), 28, 14); pen.fill();
    label(pen, values.address ?? '', width / 2, 25, Math.max(10, width - 210), night ? '#c9d3d8' : '#4b5a62', 'center');
  })),
  frame('macos-window-mockup', [{ id: 'title', kind: 'text', label: ['Window title', 'Tên cửa sổ'], initial: 'Preview', optional: true }, dark], (drawn, values, unit) => windowed(drawn, unit, 38, 12, (pen, width) => { const night = values.dark === '1'; pen.fillStyle = night ? '#2a3238' : '#e9ecee'; pen.fillRect(0, 0, width, 38); dots(pen, 19); label(pen, values.title ?? '', width / 2, 20, Math.max(10, width - 180), night ? '#c9d3d8' : '#4b5a62', 'center'); })),
  frame('windows-window-mockup', [{ id: 'title', kind: 'text', label: ['Window title', 'Tên cửa sổ'], initial: 'Preview', optional: true }, dark], (drawn, values, unit) => windowed(drawn, unit, 34, 8, (pen, width) => {
    const night = values.dark === '1', line = night ? '#e6ebee' : '#24323a';
    pen.fillStyle = night ? '#22292e' : '#f3f3f3'; pen.fillRect(0, 0, width, 34); label(pen, values.title ?? '', 14, 18, Math.max(10, width - 170), line);
    pen.strokeStyle = line; pen.lineWidth = 1.2; pen.beginPath();
    pen.moveTo(width - 118, 17); pen.lineTo(width - 108, 17); pen.rect(width - 73, 12, 10, 10); pen.moveTo(width - 28, 12); pen.lineTo(width - 18, 22); pen.moveTo(width - 18, 12); pen.lineTo(width - 28, 22); pen.stroke();
  })),
  frame('phone-mockup', [color('body', ['Phone color', 'Màu điện thoại'], '#14181b')], (drawn, values) => { const { canvas, pen, edge, screen } = device(drawn, 19.5 / 9, .035, .12, paint(values.body)); pen.fillStyle = '#000000'; pen.beginPath(); pen.roundRect(edge + screen.width * .36, edge + screen.width * .03, screen.width * .28, screen.width * .075, screen.width); pen.fill(); return canvas; }),
  frame('laptop-mockup', [color('body', ['Laptop color', 'Màu máy'], '#b9c0c4')], (drawn, values) => {
    const { canvas, width, height } = device(drawn, 10 / 16, .022, .008, '#14181b'), base = Math.round(width * .035), reach = Math.round(width * .08), made = makeCanvas(width + reach * 2, height + base), { pen } = made;
    pen.drawImage(canvas, reach, 0);
    pen.fillStyle = paint(values.body); pen.beginPath(); pen.roundRect(0, height, made.width, base, [base * .15, base * .15, base, base]); pen.fill();
    pen.fillStyle = 'rgb(0 0 0 / 18%)'; pen.beginPath(); pen.roundRect(made.width * .43, height, made.width * .14, base * .35, [0, 0, base * .3, base * .3]); pen.fill();
    return made.canvas;
  }),
  frame('screenshot-background', [range('radius', ['Corner radius', 'Bo góc'], 12, 0, 60, 'px')], (drawn, values, unit) => { const made = makeCanvas(drawn.width, drawn.height); made.pen.roundRect(0, 0, made.width, made.height, Number(values.radius) * unit); made.pen.clip(); made.pen.drawImage(drawn.canvas, 0, 0); return made.canvas; }),
];
