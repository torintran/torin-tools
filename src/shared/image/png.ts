import { zlibSync } from 'fflate';
import { quantize } from 'gifenc/dist/gifenc.esm.js';
import { toPalette } from './dither.ts';

const table = Uint32Array.from({ length: 256 }, (_, value) => { for (let bit = 0; bit < 8; bit++) value = value & 1 ? value >>> 1 ^ 0xedb88320 : value >>> 1; return value >>> 0; });
export function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = table[(crc ^ byte) & 255] ^ crc >>> 8;
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array) {
  const bytes = new Uint8Array(data.length + 12), view = new DataView(bytes.buffer);
  view.setUint32(0, data.length);
  for (let index = 0; index < 4; index++) bytes[4 + index] = type.charCodeAt(index);
  bytes.set(data, 8);
  view.setUint32(data.length + 8, crc32(bytes.subarray(4, data.length + 8)));
  return bytes;
}
/** PNG with a palette of up to 256 colours: far smaller than the 24-bit PNG a canvas writes. */
export function encodePalettePng(rgba: Uint8ClampedArray, width: number, height: number, colors: number, smooth = true) {
  let alpha = false;
  for (let at = 3; at < rgba.length; at += 4) if (rgba[at] < 255) { alpha = true; break; }
  const format = alpha ? 'rgba4444' : 'rgb565', palette = quantize(rgba, colors, { format }), index = toPalette(rgba, width, palette, format, smooth);
  const bits = palette.length <= 2 ? 1 : palette.length <= 4 ? 2 : palette.length <= 16 ? 4 : 8, row = Math.ceil(width * bits / 8) + 1, raw = new Uint8Array(row * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) raw[y * row + 1 + (x * bits >> 3)] |= index[y * width + x] << 8 - bits - x * bits % 8;
  const header = new Uint8Array(13), view = new DataView(header.buffer);
  view.setUint32(0, width); view.setUint32(4, height); header[8] = bits; header[9] = 3;
  const parts = [Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10), chunk('IHDR', header), chunk('PLTE', Uint8Array.from(palette.flatMap(([r, g, b]) => [r, g, b]))),
    ...(alpha ? [chunk('tRNS', Uint8Array.from(palette.map((entry) => entry[3] ?? 255)))] : []), chunk('IDAT', zlibSync(raw, { level: 9 })), chunk('IEND', new Uint8Array())];
  return new Blob(parts as BlobPart[], { type: 'image/png' });
}
