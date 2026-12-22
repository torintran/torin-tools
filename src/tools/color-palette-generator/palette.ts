import { InputError } from '../../shared/quick-tool/types.ts';
import { formatColor, oklabToRgb, parseColor, rgbToOklab, type Rgba } from '../color-converter/color.ts';

export function readColor(value: string): Rgba {
  try { return { ...parseColor(value).color, alpha: 1 }; } catch { throw new InputError(`“${value.slice(0, 30)}” is not a color. Try #3f8f78 or teal.`, `“${value.slice(0, 30)}” không phải màu. Hãy thử #3f8f78 hoặc teal.`); }
}
export const toHex = (color: Omit<Rgba, 'alpha'>) => formatColor({ ...color, alpha: 1 }).hex.toLowerCase();
export const polar = (color: Rgba) => { const { L, a, b } = rgbToOklab(color); return { L, C: Math.hypot(a, b), h: Math.atan2(b, a) }; };
/** OKLCH colour, with less chroma when needed to stay inside sRGB instead of shifting its hue. */
export function fromPolar(L: number, C: number, h: number): Rgba {
  let low = 0, high = C;
  const at = (chroma: number) => oklabToRgb(L, chroma * Math.cos(h), chroma * Math.sin(h)), fits = (chroma: number) => { const { r, g, b } = at(chroma); return [r, g, b].every((channel) => channel >= -1e-4 && channel <= 1.0001); };
  if (!fits(C)) { for (let step = 0; step < 20; step++) { const middle = (low + high) / 2; if (fits(middle)) low = middle; else high = middle; } high = low; }
  const clamp = (value: number) => Math.min(1, Math.max(0, value)), { r, g, b } = at(high);
  return { r: clamp(r), g: clamp(g), b: clamp(b), alpha: 1 };
}

const linear = (c: number) => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, gamma = (c: number) => { const value = Math.min(1, Math.max(0, c)); return value <= .0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - .055; };
/** Full dichromacy matrices for linear RGB from Machado, Oliveira and Fernandes (2009). */
const matrices = {
  protanopia: [.152286, 1.052583, -.204868, .114503, .786281, .099216, -.003882, -.048116, 1.051998],
  deuteranopia: [.367322, .860646, -.227968, .280085, .672501, .047413, -.01182, .04294, .968881],
  tritanopia: [1.255528, -.076749, -.178779, -.078411, .930809, .147602, .004733, .691367, .3039],
} as const;
export type Deficiency = keyof typeof matrices | 'achromatopsia';
export function simulate({ r, g, b }: { r: number; g: number; b: number }, kind: Deficiency) {
  const [x, y, z] = [linear(r), linear(g), linear(b)];
  if (kind === 'achromatopsia') { const gray = gamma(.2126 * x + .7152 * y + .0722 * z); return { r: gray, g: gray, b: gray }; }
  const m = matrices[kind];
  return { r: gamma(m[0] * x + m[1] * y + m[2] * z), g: gamma(m[3] * x + m[4] * y + m[5] * z), b: gamma(m[6] * x + m[7] * y + m[8] * z) };
}
