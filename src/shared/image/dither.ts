import { applyPalette } from 'gifenc/dist/gifenc.esm.js';

/**
 * Colour index of every pixel. With `smooth`, the rounding error of each pixel is passed to its
 * neighbours (Floyd–Steinberg), so skies and gradients do not turn into visible steps.
 */
export function toPalette(rgba: Uint8ClampedArray, width: number, palette: readonly (readonly number[])[], format: 'rgb565' | 'rgba4444', smooth: boolean) {
  if (!smooth || format === 'rgba4444') return applyPalette(rgba, palette as number[][], format);
  const height = rgba.length / 4 / width, index = new Uint8Array(width * height), nearest = new Int16Array(32_768).fill(-1);
  let row = new Float32Array((width + 2) * 3), below = new Float32Array((width + 2) * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4, slot = (x + 1) * 3, [r, g, b] = [0, 1, 2].map((channel) => Math.min(255, Math.max(0, rgba[at + channel] + row[slot + channel]))), key = r >> 3 << 10 | g >> 3 << 5 | b >> 3;
      let best = nearest[key];
      if (best < 0) {
        let least = Infinity;
        for (let entry = 0; entry < palette.length; entry++) { const [pr, pg, pb] = palette[entry], gap = (pr - r) ** 2 * 2 + (pg - g) ** 2 * 4 + (pb - b) ** 2 * 3; if (gap < least) { least = gap; best = entry; } }
        nearest[key] = best;
      }
      index[y * width + x] = best;
      for (let channel = 0; channel < 3; channel++) {
        const error = [r, g, b][channel] - palette[best][channel];
        row[slot + 3 + channel] += error * 7 / 16; below[slot - 3 + channel] += error * 3 / 16; below[slot + channel] += error * 5 / 16; below[slot + 3 + channel] += error / 16;
      }
    }
    [row, below] = [below, row.fill(0)];
  }
  return index;
}
