/** Pixel filters on RGBA bytes, without a canvas so they run in tests too. Alpha is kept. */
export type Pixels = { data: Uint8ClampedArray; width: number; height: number };
type Rgb = readonly [number, number, number];

export const parseHex = (value: string): Rgb => {
  const text = value.replace('#', ''), full = text.length === 3 ? [...text].map((digit) => digit + digit).join('') : text;
  const number = /^[\da-f]{6}$/i.test(full) ? parseInt(full, 16) : 0;
  return [number >> 16, number >> 8 & 255, number & 255];
};
export const luma = (r: number, g: number, b: number) => .2126 * r + .7152 * g + .0722 * b;

function map({ data }: Pixels, change: (r: number, g: number, b: number, at: number) => Rgb) {
  for (let at = 0; at < data.length; at += 4) { const [r, g, b] = change(data[at], data[at + 1], data[at + 2], at); data[at] = r; data[at + 1] = g; data[at + 2] = b; }
}
/** One table for all channels: the fastest way to run a per-channel curve. */
function curve({ data }: Pixels, change: (value: number) => number) {
  const table = Uint8ClampedArray.from({ length: 256 }, (_, value) => change(value));
  for (let at = 0; at < data.length; at += 4) { data[at] = table[data[at]]; data[at + 1] = table[data[at + 1]]; data[at + 2] = table[data[at + 2]]; }
}
const mix = (from: number, to: number, share: number) => from + (to - from) * share;
/** Colour matrix, faded by `share`. */
const matrix = (image: Pixels, m: readonly number[], share = 1) => map(image, (r, g, b) => [mix(r, m[0] * r + m[1] * g + m[2] * b, share), mix(g, m[3] * r + m[4] * g + m[5] * b, share), mix(b, m[6] * r + m[7] * g + m[8] * b, share)]);

function convolve({ data, width, height }: Pixels, kernel: readonly number[], offset = 0, gray = false) {
  const source = data.slice(), size = Math.sqrt(kernel.length), half = (size - 1) / 2;
  if (gray) for (let at = 0; at < source.length; at += 4) source[at] = source[at + 1] = source[at + 2] = luma(source[at], source[at + 1], source[at + 2]);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let r = offset, g = offset, b = offset;
    for (let ky = 0; ky < size; ky++) for (let kx = 0; kx < size; kx++) {
      const weight = kernel[ky * size + kx];
      if (!weight) continue;
      const from = (Math.min(height - 1, Math.max(0, y + ky - half)) * width + Math.min(width - 1, Math.max(0, x + kx - half))) * 4;
      r += source[from] * weight; g += source[from + 1] * weight; b += source[from + 2] * weight;
    }
    const to = (y * width + x) * 4;
    data[to] = r; data[to + 1] = g; data[to + 2] = b;
  }
}
/** Three box blurs come close to a Gaussian, at the same cost for any radius. Colour is weighted by alpha, so clear edges do not darken. */
export function blur({ data, width, height }: Pixels, radius: number) {
  const size = Math.max(1, Math.round(radius)), work = new Float32Array(data.length);
  for (let at = 0; at < data.length; at += 4) { const alpha = data[at + 3] / 255; work[at] = data[at] * alpha; work[at + 1] = data[at + 1] * alpha; work[at + 2] = data[at + 2] * alpha; work[at + 3] = data[at + 3]; }
  const line = new Float32Array(Math.max(width, height) * 4);
  const pass = (count: number, start: number, step: number) => {
    for (let channel = 0; channel < 4; channel++) {
      let sum = 0;
      const value = (index: number) => work[start + Math.min(count - 1, Math.max(0, index)) * step + channel];
      for (let index = -size; index <= size; index++) sum += value(index);
      for (let index = 0; index < count; index++) { line[index * 4 + channel] = sum / (size * 2 + 1); sum += value(index + size + 1) - value(index - size); }
    }
    for (let index = 0; index < count; index++) for (let channel = 0; channel < 4; channel++) work[start + index * step + channel] = line[index * 4 + channel];
  };
  for (let round = 0; round < 3; round++) { for (let y = 0; y < height; y++) pass(width, y * width * 4, 4); for (let x = 0; x < width; x++) pass(height, x * 4, width * 4); }
  for (let at = 0; at < data.length; at += 4) { const alpha = work[at + 3] / 255 || 1; data[at] = work[at] / alpha; data[at + 1] = work[at + 1] / alpha; data[at + 2] = work[at + 2] / alpha; data[at + 3] = work[at + 3]; }
}
export function pixelate({ data, width, height }: Pixels, block: number, area = { left: 0, top: 0, right: width, bottom: height }) {
  for (let top = area.top; top < area.bottom; top += block) for (let left = area.left; left < area.right; left += block) {
    const sum = [0, 0, 0, 0], right = Math.min(area.right, left + block), bottom = Math.min(area.bottom, top + block), count = (right - left) * (bottom - top);
    for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) for (let channel = 0; channel < 4; channel++) sum[channel] += data[(y * width + x) * 4 + channel];
    for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) for (let channel = 0; channel < 4; channel++) data[(y * width + x) * 4 + channel] = sum[channel] / count;
  }
}
/** Rotation of colour that keeps brightness (the CSS and SVG `hue-rotate` matrix). */
function hue(image: Pixels, degrees: number) {
  const c = Math.cos(degrees * Math.PI / 180), s = Math.sin(degrees * Math.PI / 180);
  matrix(image, [.213 + c * .787 - s * .213, .715 - c * .715 - s * .715, .072 - c * .072 + s * .928, .213 - c * .213 + s * .143, .715 + c * .285 + s * .14, .072 - c * .072 - s * .283, .213 - c * .213 - s * .787, .715 - c * .715 + s * .715, .072 + c * .928 + s * .072]);
}
const saturate = (image: Pixels, amount: number) => map(image, (r, g, b) => { const gray = luma(r, g, b); return [mix(gray, r, amount), mix(gray, g, amount), mix(gray, b, amount)]; });

export type FilterValues = { amount: number; second: number; a: Rgb; b: Rgb };
export const filters: Readonly<Record<string, (image: Pixels, values: FilterValues) => void>> = {
  grayscale: (image, { amount }) => saturate(image, 1 - amount / 100),
  sepia: (image, { amount }) => matrix(image, [.393, .769, .189, .349, .686, .168, .272, .534, .131], amount / 100),
  invert: (image, { amount }) => curve(image, (value) => mix(value, 255 - value, amount / 100)),
  brightness: (image, { amount, second }) => curve(image, (value) => (value * (1 + amount / 100) - 127.5) * (1 + second / 100) + 127.5),
  saturation: (image, { amount }) => saturate(image, 1 + amount / 100),
  gamma: (image, { amount }) => curve(image, (value) => 255 * (value / 255) ** (1 / (amount / 100))),
  hue: (image, { amount }) => hue(image, amount),
  duotone: (image, { a, b }) => map(image, (r, g, blue) => { const share = luma(r, g, blue) / 255; return [mix(a[0], b[0], share), mix(a[1], b[1], share), mix(a[2], b[2], share)]; }),
  colorize: (image, { a, amount }) => map(image, (r, g, blue) => { const light = luma(r, g, blue) / 255, tint = (channel: number) => light < .5 ? channel * light * 2 : mix(channel, 255, light * 2 - 1); return [mix(r, tint(a[0]), amount / 100), mix(g, tint(a[1]), amount / 100), mix(blue, tint(a[2]), amount / 100)]; }),
  posterize: (image, { amount }) => curve(image, (value) => Math.round(value / 255 * (amount - 1)) / (amount - 1) * 255),
  threshold: (image, { amount }) => map(image, (r, g, b) => luma(r, g, b) >= amount / 100 * 255 ? [255, 255, 255] : [0, 0, 0]),
  solarize: (image, { amount }) => curve(image, (value) => value > amount / 100 * 255 ? 255 - value : value),
  blur: (image, { amount }) => blur(image, amount),
  sharpen: (image, { amount }) => { const soft = { ...image, data: image.data.slice() }; blur(soft, 1); for (let at = 0; at < image.data.length; at++) if (at % 4 < 3) image.data[at] += (image.data[at] - soft.data[at]) * amount / 40; },
  emboss: (image, { amount }) => { const k = amount / 50; convolve(image, [-2 * k, -k, 0, -k, 0, k, 0, k, 2 * k], 128, true); },
  edges: (image, { amount }) => {
    const { data, width, height } = image, gray = new Float32Array(width * height);
    for (let index = 0; index < gray.length; index++) gray[index] = luma(data[index * 4], data[index * 4 + 1], data[index * 4 + 2]);
    const at = (x: number, y: number) => gray[Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))];
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const gx = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1), gy = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1);
      const to = (y * width + x) * 4; data[to] = data[to + 1] = data[to + 2] = Math.hypot(gx, gy) * amount / 100;
    }
  },
  /** Pencil look: the picture divided by its blurred negative (colour dodge). */
  sketch: (image, { amount }) => { saturate(image, 0); const soft = { ...image, data: image.data.slice() }; curve(soft, (value) => 255 - value); blur(soft, Math.max(1, amount / 8)); for (let at = 0; at < image.data.length; at += 4) { const value = Math.min(255, image.data[at] * 255 / Math.max(1, 255 - soft.data[at])); image.data[at] = image.data[at + 1] = image.data[at + 2] = value; } },
  halftone: (image, { amount, a, b }) => {
    const { data, width, height } = image, cell = Math.max(3, amount), source = data.slice(), cos = Math.SQRT1_2;
    // The dot grid is turned by 45°, as in print, so the eye does not see rows.
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const u = (x * cos + y * cos) / cell, v = (y * cos - x * cos) / cell, cu = Math.floor(u) + .5, cv = Math.floor(v) + .5;
      const sx = Math.min(width - 1, Math.max(0, Math.round((cu - cv) * cos * cell))), sy = Math.min(height - 1, Math.max(0, Math.round((cu + cv) * cos * cell))), from = (sy * width + sx) * 4;
      const dark = 1 - luma(source[from], source[from + 1], source[from + 2]) / 255, distance = Math.hypot(u - cu, v - cv) * cell, edge = Math.min(1, Math.max(0, Math.sqrt(dark) * cell * .72 - distance + .5)), to = (y * width + x) * 4;
      for (let channel = 0; channel < 3; channel++) data[to + channel] = mix(b[channel], a[channel], edge);
    }
  },
  pixelate: (image, { amount }) => pixelate(image, Math.max(2, amount)),
  vignette: (image, { amount, second }) => { const { width, height } = image, start = second / 100; map(image, (r, g, b, at) => { const index = at / 4, distance = Math.hypot((index % width) / width * 2 - 1, Math.floor(index / width) / height * 2 - 1) / Math.SQRT2, share = Math.min(1, Math.max(0, (distance - start) / (1 - start || 1))), dark = 1 - share * share * (3 - 2 * share) * amount / 100; return [r * dark, g * dark, b * dark]; }); },
  /** Repeatable grain, the same on every run so the preview matches the download. */
  grain: (image, { amount }) => { let state = 123_456_789; map(image, (r, g, b) => { state ^= state << 13; state ^= state >>> 17; state ^= state << 5; const noise = ((state >>> 0) / 4_294_967_296 - .5) * amount * 1.6; return [r + noise, g + noise, b + noise]; }); },
};

/** Clears pixels close to a colour. `soft` widens the band where alpha fades, so edges stay smooth. */
export function keyOut({ data }: Pixels, color: Rgb, tolerance: number, soft: number) {
  const reach = tolerance / 100 * 441.7, fade = Math.max(1, soft / 100 * 200);
  for (let at = 0; at < data.length; at += 4) { const distance = Math.hypot(data[at] - color[0], data[at + 1] - color[1], data[at + 2] - color[2]); if (distance < reach + fade) data[at + 3] = Math.min(data[at + 3], Math.max(0, (distance - reach) / fade) * 255); }
}
/** Clears only pixels joined to the edge, so white eyes or shirts inside the subject stay. */
export function keyFromEdges(image: Pixels, color: Rgb, tolerance: number) {
  const { data, width, height } = image, reach = tolerance / 100 * 441.7, seen = new Uint8Array(width * height), stack: number[] = [];
  const near = (index: number) => Math.hypot(data[index * 4] - color[0], data[index * 4 + 1] - color[1], data[index * 4 + 2] - color[2]) <= reach || data[index * 4 + 3] === 0;
  const visit = (index: number) => { if (!seen[index] && near(index)) { seen[index] = 1; stack.push(index); } };
  for (let x = 0; x < width; x++) { visit(x); visit((height - 1) * width + x); }
  for (let y = 0; y < height; y++) { visit(y * width); visit(y * width + width - 1); }
  while (stack.length) { const index = stack.pop()!, x = index % width; if (x) visit(index - 1); if (x < width - 1) visit(index + 1); if (index >= width) visit(index - width); if (index < width * (height - 1)) visit(index + width); }
  for (let index = 0; index < seen.length; index++) if (seen[index]) data[index * 4 + 3] = 0;
}
/** Bounding box of what differs from the corner colour, or of everything not transparent. */
export function contentBox({ data, width, height }: Pixels, tolerance: number) {
  const reach = tolerance / 100 * 441.7, clear = data[3] === 0;
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const at = (y * width + x) * 4, empty = clear ? data[at + 3] === 0 : Math.hypot(data[at] - data[0], data[at + 1] - data[1], data[at + 2] - data[2]) <= reach;
    if (!empty) { if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y; }
  }
  return right < 0 ? undefined : { left, top, width: right - left + 1, height: bottom - top + 1 };
}
/** Main colours by median cut, most common first. */
export function mainColors({ data }: Pixels, count: number) {
  type Entry = readonly [r: number, g: number, b: number, weight: number];
  const bins = new Map<number, [number, number, number, number]>();
  for (let at = 0; at < data.length; at += 4) { if (data[at + 3] < 128) continue; const key = data[at] >> 3 << 10 | data[at + 1] >> 3 << 5 | data[at + 2] >> 3, bin = bins.get(key) ?? [0, 0, 0, 0]; bin[0] += data[at]; bin[1] += data[at + 1]; bin[2] += data[at + 2]; bin[3]++; bins.set(key, bin); }
  const entries: Entry[] = [...bins.values()].map(([r, g, b, n]) => [r / n, g / n, b / n, n]), total = entries.reduce((sum, [, , , n]) => sum + n, 0);
  const spread = (box: readonly Entry[]) => { const ranges = [0, 1, 2].map((channel) => { const list = box.map((entry) => entry[channel]); return list.reduce((a, b) => Math.max(a, b), 0) - list.reduce((a, b) => Math.min(a, b), 255); }), channel = ranges.indexOf(Math.max(...ranges)); return { channel, range: ranges[channel], weight: box.reduce((sum, entry) => sum + entry[3], 0) }; };
  const boxes: Entry[][] = entries.length ? [entries] : [];
  while (boxes.length < count) {
    const [best] = boxes.map((box, index) => ({ index, ...spread(box) })).filter(({ index }) => boxes[index].length > 1).sort((a, b) => b.range * Math.sqrt(b.weight) - a.range * Math.sqrt(a.weight));
    if (!best) break;
    const box = boxes[best.index].sort((a, b) => a[best.channel] - b[best.channel]);
    let sum = 0, cut = 0;
    while (cut < box.length - 1 && sum + box[cut][3] <= best.weight / 2) sum += box[cut++][3];
    cut = Math.max(1, cut);
    boxes.splice(best.index, 1, box.slice(0, cut), box.slice(cut));
  }
  return boxes.map((box) => { const weight = box.reduce((sum, entry) => sum + entry[3], 0), average = (channel: 0 | 1 | 2) => Math.round(box.reduce((sum, entry) => sum + entry[channel] * entry[3], 0) / weight); return { color: [average(0), average(1), average(2)] as Rgb, share: weight / total }; }).sort((a, b) => b.share - a.share);
}
export const hexOf = (color: Rgb) => '#' + color.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('');
