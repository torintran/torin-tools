import type { FileMode } from '../../shared/file-tool/types.ts';
import { InputError } from '../../shared/quick-tool/types.ts';
import { check, color, paint, pictureHint, range } from '../../shared/image/fields.ts';
import { encode, encodeIco, imageTypes, loadImage, makeCanvas, scaled, stem } from '../../shared/image/files.ts';

/** A square icon with the picture inside it, `padding` percent in from the edges. */
function icon(image: HTMLImageElement, size: number, padding = 0, background?: string) {
  const made = makeCanvas(size, size), inner = Math.max(1, Math.round(size * (1 - padding / 50)));
  if (background) { made.pen.fillStyle = background; made.pen.fillRect(0, 0, size, size); }
  made.pen.drawImage(scaled(image, inner, inner, 'contain'), Math.round((size - inner) / 2), Math.round((size - inner) / 2));
  return made.canvas;
}
const png = async (name: string, canvas: HTMLCanvasElement) => ({ name, blob: await encode(canvas, 'png'), detail: `${canvas.width} × ${canvas.height} px` });
const ico = async (name: string, canvases: readonly HTMLCanvasElement[]) => ({ name, detail: canvases.map(({ width }) => width).join(', ') + ' px', blob: new Blob([encodeIco(await Promise.all(canvases.map(async (canvas) => ({ size: canvas.width, png: new Uint8Array(await (await encode(canvas, 'png')).arrayBuffer()) })))) as BlobPart], { type: 'image/x-icon' }) });
const padding = range('padding', ['Space around the picture', 'Khoảng trống quanh ảnh'], 0, 0, 40, '%'), sizes = [16, 24, 32, 48, 64, 128, 256];

export const modes: readonly FileMode[] = [
  { id: 'favicon-generator', accept: imageTypes, hint: pictureHint, fields: [{ id: 'name', kind: 'text', label: ['Site name', 'Tên trang'], initial: 'My site' }, color('theme', ['Theme color', 'Màu chủ đạo'], '#103d35'), color('background', ['Background of the phone icon', 'Nền biểu tượng điện thoại'], '#ffffff'), padding], async run([file], values) {
    const image = await loadImage(file), space = Number(values.padding), back = paint(values.background), name = values.name.trim();
    const manifest = JSON.stringify({ name, short_name: name, icons: [192, 512].map((size) => ({ src: `/icon-${size}.png`, sizes: `${size}x${size}`, type: 'image/png' })).concat([{ src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' } as never]), theme_color: paint(values.theme), background_color: back, display: 'standalone' }, null, 2);
    const svg = /svg/.test(file.type) || /\.svg$/i.test(file.name);
    return {
      files: [await ico('favicon.ico', [16, 32, 48].map((size) => icon(image, size, space))), ...(svg ? [{ name: 'icon.svg', blob: new Blob([file], { type: 'image/svg+xml' }) }] : [await png('favicon-32.png', icon(image, 32, space))]), await png('apple-touch-icon.png', icon(image, 180, Math.max(space, 8), back)), await png('icon-192.png', icon(image, 192, space)), await png('icon-512.png', icon(image, 512, space)),
        // Android cuts maskable icons to a circle, so the picture stays in the middle 80%.
        await png('icon-maskable-512.png', icon(image, 512, Math.max(space, 12), back)), { name: 'manifest.webmanifest', blob: new Blob([manifest], { type: 'application/manifest+json' }) }],
      text: ['<link rel="icon" href="/favicon.ico" sizes="32x32">', svg ? '<link rel="icon" href="/icon.svg" type="image/svg+xml">' : '<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png">', '<link rel="apple-touch-icon" href="/apple-touch-icon.png">', '<link rel="manifest" href="/manifest.webmanifest">', `<meta name="theme-color" content="${paint(values.theme)}">`].join('\n'),
      note: ['Put the files in the root folder of your site and the HTML in <head>.', 'Đặt các tệp ở thư mục gốc của trang và chèn HTML vào <head>.'],
    };
  } },
  { id: 'image-to-ico', accept: imageTypes, hint: pictureHint, fields: [padding, ...sizes.map((size) => check('s' + size, `${size} × ${size}`, [16, 32, 48, 256].includes(size)))], async run([file], values) {
    const chosen = sizes.filter((size) => values['s' + size] === '1');
    if (!chosen.length) throw new InputError('Choose at least one size.', 'Hãy chọn ít nhất một kích thước.');
    const image = await loadImage(file);
    return { files: [await ico(stem(file.name) + '.ico', chosen.map((size) => icon(image, size, Number(values.padding))))] };
  } },
  { id: 'app-icon-generator', accept: imageTypes, hint: ['Use a square picture of 1024 × 1024 px or more.', 'Nên dùng ảnh vuông từ 1024 × 1024 px.'], fields: [color('background', ['Background', 'Màu nền'], '#ffffff'), padding], async run([file], values) {
    const image = await loadImage(file), back = paint(values.background), space = Number(values.padding), make = (name: string, size: number, extra = 0) => png(name, icon(image, size, Math.max(space, extra), back)), files = [];
    for (const [name, size] of [['AppStore-1024', 1024], ['iPhone-60@3x', 180], ['iPhone-60@2x', 120], ['iPad-76@2x', 152], ['iPadPro-83.5@2x', 167], ['Spotlight-40@3x', 120], ['Spotlight-40@2x', 80], ['Settings-29@3x', 87], ['Settings-29@2x', 58], ['Notification-20@3x', 60], ['Notification-20@2x', 40]] as const) files.push(await make(`ios-${name}.png`, size));
    files.push(await make('android-play-store-512.png', 512));
    for (const [name, size] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]] as const) files.push(await make(`android-${name}-ic_launcher.png`, size), await make(`android-${name}-ic_launcher_foreground.png`, size * 2.25, 17));
    return { files, note: Math.min(image.naturalWidth, image.naturalHeight) < 1024 ? ['The picture is smaller than 1024 px, so large icons will look soft.', 'Ảnh nhỏ hơn 1024 px nên biểu tượng lớn sẽ bị mờ.'] : undefined };
  } },
];
