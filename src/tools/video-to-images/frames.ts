import type { CanvasSinkOptions, Input, WrappedCanvas } from 'mediabunny';
import type { FileContext } from '../../shared/file-tool/types.ts';
import { encode, makeCanvas } from '../../shared/image/files.ts';
import { openMedia } from '../../shared/media/media.ts';
import { unreadable, videoTrack } from '../../shared/media/video.ts';

/** Opens a video to read pictures from it. Call `input.dispose()` when done. */
export async function openFrames(file: File, options: CanvasSinkOptions = {}) {
  const { CanvasSink } = await import('mediabunny');
  let input: Input | undefined;
  try {
    input = await openMedia(file);
    const track = await videoTrack(input, file);
    if (!await track.canDecode()) throw unreadable(file, await track.getCodec());
    return { input, sink: new CanvasSink(track, options), duration: await track.computeDuration(), first: Math.max(0, await track.getFirstTimestamp()), width: await track.getDisplayWidth(), height: await track.getDisplayHeight() };
  } catch (error) { input?.dispose(); throw error; }
}
/** One picture of a video as a PNG, for drawing areas on. */
export async function frameAt(file: File, at: number) {
  const { input, sink, duration, first } = await openFrames(file);
  try {
    const found = await sink.getCanvas(Math.max(first, Math.min(at, duration - .05))), { canvas, pen } = makeCanvas(found!.canvas.width, found!.canvas.height);
    pen.drawImage(found!.canvas, 0, 0);
    return new File([await encode(canvas, 'png')], file.name + '.png', { type: 'image/png' });
  } finally { input.dispose(); }
}
/** Evenly spaced moments from `from` to before `to`. */
export function moments(from: number, to: number, every: number) { return Array.from({ length: Math.max(1, Math.ceil((to - from) / every - 1e-6)) }, (_, index) => from + index * every); }
export async function visit(sink: Awaited<ReturnType<typeof openFrames>>['sink'], times: readonly number[], context: Pick<FileContext, 'check' | 'progress'>, work: (frame: WrappedCanvas, index: number) => void | Promise<void>) {
  let index = 0;
  for await (const frame of sink.canvasesAtTimestamps(times)) { if (frame) await work(frame, index); index++; context.progress(index / times.length); context.check(); }
}
