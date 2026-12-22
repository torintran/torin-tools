import type { FileContext, OutputFile } from '../file-tool/types.ts';
import { InputError } from '../quick-tool/types.ts';

export const imageTypes = 'image/*,.jpg,.jpeg,.png,.webp,.avif,.gif,.bmp,.svg,.ico';
/** Above this many pixels some browsers return an empty canvas instead of an error. */
export const maxPixels = 100_000_000;
export const maxSide = 16_384;

const cache = new WeakMap<File, Promise<HTMLImageElement>>();
/** Decodes a picture once per file. Drawing it applies the camera's rotation. */
export function loadImage(file: File): Promise<HTMLImageElement> {
  let found = cache.get(file);
  if (!found) {
    found = (async () => {
      const url = URL.createObjectURL(file.type || !/\.svg$/i.test(file.name) ? file : new Blob([file], { type: 'image/svg+xml' }));
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
        if (!image.naturalWidth) throw new Error('No size');
        return image;
      } catch {
        throw new InputError(`“${file.name}” is not a picture this browser can open.${/\.hei[cf]$/i.test(file.name) ? ' HEIC photos open in Safari only.' : ''}`, `Trình duyệt không mở được ảnh “${file.name}”.${/\.hei[cf]$/i.test(file.name) ? ' Ảnh HEIC chỉ mở được trong Safari.' : ''}`);
      } finally {
        // The decoded picture stays in memory; the address is no longer needed.
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
    })();
    cache.set(file, found);
    found.catch(() => cache.delete(file));
  }
  return found;
}

export function makeCanvas(width: number, height: number) {
  const [w, h] = [Math.max(1, Math.round(width)), Math.max(1, Math.round(height))];
  if (w > maxSide || h > maxSide || w * h > maxPixels) throw new InputError(`${w} × ${h} is too large. The limit is ${maxSide} px a side and 100 megapixels.`, `${w} × ${h} quá lớn. Giới hạn là ${maxSide} px mỗi cạnh và 100 megapixel.`);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  if (!pen) throw new InputError('This browser has no memory left for the picture.', 'Trình duyệt không còn đủ bộ nhớ cho ảnh.');
  pen.imageSmoothingQuality = 'high';
  return { canvas, pen, width: w, height: h };
}
export async function drawFile(file: File) {
  const image = await loadImage(file), made = makeCanvas(image.naturalWidth, image.naturalHeight);
  made.pen.drawImage(image, 0, 0, made.width, made.height);
  return made;
}

export type Format = 'png' | 'jpeg' | 'webp' | 'bmp' | 'ico';
export const extension: Record<Format, string> = { png: 'png', jpeg: 'jpg', webp: 'webp', bmp: 'bmp', ico: 'ico' };
/** The format to save a file in when the tool has no opinion: its own if a canvas can write it. */
export const formatOf = (file: File): Format => /jpe?g/i.test(file.type) || /\.jpe?g$/i.test(file.name) ? 'jpeg' : /webp/i.test(file.type) || /\.webp$/i.test(file.name) ? 'webp' : 'png';

/** 24-bit BMP, or 32-bit with alpha when the picture has transparent parts. */
export function encodeBmp({ data, width, height }: { data: Uint8ClampedArray; width: number; height: number }) {
  let alpha = false;
  for (let at = 3; at < data.length; at += 4) if (data[at] < 255) { alpha = true; break; }
  const size = alpha ? 4 : 3, row = Math.ceil(width * size / 4) * 4, header = alpha ? 108 : 40, offset = 14 + header, bytes = new Uint8Array(offset + row * height), view = new DataView(bytes.buffer);
  bytes.set([66, 77]);
  view.setUint32(2, bytes.length, true); view.setUint32(10, offset, true); view.setUint32(14, header, true);
  view.setInt32(18, width, true); view.setInt32(22, height, true); view.setUint16(26, 1, true); view.setUint16(28, size * 8, true);
  view.setUint32(30, alpha ? 3 : 0, true); view.setUint32(34, row * height, true); view.setUint32(38, 2835, true); view.setUint32(42, 2835, true);
  if (alpha) { view.setUint32(54, 0xff0000, true); view.setUint32(58, 0xff00, true); view.setUint32(62, 0xff, true); view.setUint32(66, 0xff000000, true); view.setUint32(70, 0x73524742, true); }
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const from = (y * width + x) * 4, to = offset + (height - 1 - y) * row + x * size;
    bytes[to] = data[from + 2]; bytes[to + 1] = data[from + 1]; bytes[to + 2] = data[from];
    if (alpha) bytes[to + 3] = data[from + 3];
  }
  return bytes;
}
/** ICO file that holds PNG pictures, which Windows Vista and every browser read. */
export function encodeIco(pictures: readonly { size: number; png: Uint8Array }[]) {
  let offset = 6 + 16 * pictures.length;
  const bytes = new Uint8Array(offset + pictures.reduce((sum, { png }) => sum + png.length, 0)), view = new DataView(bytes.buffer);
  view.setUint16(2, 1, true); view.setUint16(4, pictures.length, true);
  pictures.forEach(({ size, png }, index) => {
    const at = 6 + 16 * index;
    bytes[at] = bytes[at + 1] = size === 256 ? 0 : size;
    view.setUint16(at + 4, 1, true); view.setUint16(at + 6, 32, true); view.setUint32(at + 8, png.length, true); view.setUint32(at + 12, offset, true);
    bytes.set(png, offset);
    offset += png.length;
  });
  return bytes;
}
const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) => new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => {
  if (blob?.type === type) resolve(blob);
  else reject(new InputError(`This browser cannot save ${type.split('/')[1].toUpperCase()} pictures of this size. Try PNG or a smaller picture.`, `Trình duyệt không lưu được ảnh ${type.split('/')[1].toUpperCase()} cỡ này. Hãy thử PNG hoặc ảnh nhỏ hơn.`));
}, type, quality));

/** `quality` is 1 to 100. JPEG and BMP have no transparency, so `background` shows through. */
export async function encode(canvas: HTMLCanvasElement, format: Format, quality = 90, background = '#ffffff'): Promise<Blob> {
  if (format === 'jpeg') {
    const flat = makeCanvas(canvas.width, canvas.height);
    flat.pen.fillStyle = background;
    flat.pen.fillRect(0, 0, flat.width, flat.height);
    flat.pen.drawImage(canvas, 0, 0);
    return toBlob(flat.canvas, 'image/jpeg', quality / 100);
  }
  if (format === 'bmp') return new Blob([encodeBmp(canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)) as BlobPart], { type: 'image/bmp' });
  if (format === 'ico') {
    const side = Math.min(256, Math.max(canvas.width, canvas.height)), square = scaled(canvas, side, side, 'contain');
    return new Blob([encodeIco([{ size: side, png: new Uint8Array(await (await toBlob(square, 'image/png')).arrayBuffer()) }]) as BlobPart], { type: 'image/x-icon' });
  }
  return toBlob(canvas, 'image/' + format, format === 'webp' ? quality / 100 : undefined);
}

type Picture = HTMLCanvasElement | HTMLImageElement;
const sizeOf = (picture: Picture) => picture instanceof HTMLImageElement ? [picture.naturalWidth, picture.naturalHeight] : [picture.width, picture.height];
/** Shrinks in halves first: one big step skips pixels and looks jagged. */
export function scaled(picture: Picture, width: number, height: number, fit: 'fill' | 'contain' | 'cover' = 'fill', background?: string) {
  const [w, h] = sizeOf(picture), target = makeCanvas(width, height);
  const scale = fit === 'contain' ? Math.min(target.width / w, target.height / h) : Math.max(target.width / w, target.height / h);
  const [dw, dh] = fit === 'fill' ? [target.width, target.height] : [w * scale, h * scale];
  let source: Picture = picture, [sw, sh] = [w, h];
  while (sw / 2 > dw && sh / 2 > dh && sw > 2 && sh > 2) {
    const half = makeCanvas(sw / 2, sh / 2);
    half.pen.drawImage(source, 0, 0, half.width, half.height);
    source = half.canvas; sw = half.width; sh = half.height;
  }
  if (background) { target.pen.fillStyle = background; target.pen.fillRect(0, 0, target.width, target.height); }
  target.pen.drawImage(source, (target.width - dw) / 2, (target.height - dh) / 2, dw, dh);
  return target.canvas;
}

export const stem = (name: string) => name.replace(/\.[^.]+$/, '') || name;
export const saved = (file: File, suffix: string, format: Format, blob: Blob, canvas: { width: number; height: number }, compare = false): OutputFile =>
  ({ name: `${stem(file.name)}${suffix}.${extension[format]}`, blob, detail: `${canvas.width} × ${canvas.height} px`, before: compare ? file.size : undefined });
/** Runs one picture after another, so a large batch never holds them all in memory at once. */
export async function each<T>(files: readonly File[], context: FileContext, work: (file: File, index: number) => Promise<T>) {
  const results: T[] = [];
  for (const [index, file] of files.entries()) {
    if (files.length > 1) context.progress(index / files.length);
    results.push(await work(file, index));
    context.check();
  }
  return results;
}
