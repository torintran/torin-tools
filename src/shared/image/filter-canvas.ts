import type { Step } from './operations.ts';

let worker: Worker | undefined, last = 0;
const waiting = new Map<number, { resolve: (data: Uint8ClampedArray) => void; reject: (error: Error) => void }>();
function start() {
  const made = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  made.addEventListener('message', ({ data: { id, data, error } }) => {
    const job = waiting.get(id);
    waiting.delete(id);
    if (error) job?.reject(new Error(error)); else job?.resolve(data);
  });
  made.addEventListener('error', () => { for (const { reject } of waiting.values()) reject(new Error('The filter worker stopped.')); waiting.clear(); worker = undefined; });
  return made;
}
/** Runs filters on a canvas in a worker, so the page stays responsive with large photos. */
export async function filterCanvas({ canvas, pen, width, height }: { canvas: HTMLCanvasElement; pen: CanvasRenderingContext2D; width: number; height: number }, steps: readonly Step[]) {
  const { data } = pen.getImageData(0, 0, width, height), id = ++last;
  worker ??= start();
  const result = await new Promise<Uint8ClampedArray>((resolve, reject) => {
    waiting.set(id, { resolve, reject });
    worker!.postMessage({ id, image: { data, width, height }, steps }, [data.buffer]);
  });
  pen.putImageData(new ImageData(result as ImageDataArray, width, height), 0, 0);
  return canvas;
}
