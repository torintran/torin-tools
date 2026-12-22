import type { FileContext } from '../file-tool/types.ts';
import { InputError } from '../quick-tool/types.ts';

export type Frame = { data: Uint8ClampedArray; /** Milliseconds on screen. */ delay: number };
export type Animation = { width: number; height: number; frames: Frame[] };

/** Whole frames: a GIF stores only what changed since the last one. */
export async function readGif(file: File): Promise<Animation> {
  const { GifReader } = await import('omggif');
  let reader: InstanceType<typeof GifReader>;
  try { reader = new GifReader(new Uint8Array(await file.arrayBuffer()) as never); } catch { throw new InputError(`“${file.name}” is not a GIF this tool can read.`, `Không đọc được “${file.name}” dưới dạng GIF.`); }
  const { width, height } = reader, count = reader.numFrames();
  if (width * height * 4 * count > 1_500_000_000) throw new InputError('This GIF is too large to open here.', 'GIF này quá lớn để mở tại đây.');
  let screen: Uint8ClampedArray = new Uint8ClampedArray(width * height * 4), before: Uint8ClampedArray | undefined;
  const frames = Array.from({ length: count }, (_, index) => {
    const info = reader.frameInfo(index);
    if (info.disposal === 3) before = screen.slice();
    reader.decodeAndBlitFrameRGBA(index, screen as never);
    const frame = { data: screen.slice(), delay: (info.delay || 10) * 10 };
    if (info.disposal === 2) for (let y = info.y; y < info.y + info.height; y++) screen.fill(0, (y * width + info.x) * 4, (y * width + info.x + info.width) * 4);
    if (info.disposal === 3 && before) screen = before;
    return frame;
  });
  return { width, height, frames };
}
/** `loop`: true for ever, false once. */
export async function writeGif({ width, height, frames }: Animation, loop: boolean, context: Pick<FileContext, 'check' | 'progress'>, smooth = false) {
  const { GIFEncoder, quantize } = await import('gifenc/dist/gifenc.esm.js'), { toPalette } = await import('./dither.ts'), gif = GIFEncoder();
  for (const [index, { data, delay }] of frames.entries()) {
    let clear = false;
    for (let at = 3; at < data.length; at += 4) if (data[at] < 128) { clear = true; break; }
    const format = clear ? 'rgba4444' : 'rgb565', palette = quantize(data, 256, { format, oneBitAlpha: clear }), pixels = toPalette(data, width, palette, format, smooth), transparentIndex = clear ? palette.findIndex((entry) => entry[3] === 0) : -1;
    gif.writeFrame(pixels, width, height, { palette, delay, repeat: loop ? 0 : -1, transparent: transparentIndex >= 0, transparentIndex: Math.max(0, transparentIndex), dispose: clear ? 2 : 1 });
    context.progress((index + 1) / frames.length);
    // Lets the page draw, and stop, between frames.
    await new Promise((resolve) => setTimeout(resolve));
    context.check();
  }
  gif.finish();
  return new Blob([gif.bytes() as BlobPart], { type: 'image/gif' });
}
