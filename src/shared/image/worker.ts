import type { Pixels } from './filters.ts';
import { applySteps, type Step } from './operations.ts';

addEventListener('message', ({ data: { id, image, steps } }: MessageEvent<{ id: number; image: Pixels; steps: readonly Step[] }>) => {
  try {
    applySteps(image, steps);
    postMessage({ id, data: image.data }, { transfer: [image.data.buffer] });
  } catch (error) {
    postMessage({ id, error: String(error) });
  }
});
