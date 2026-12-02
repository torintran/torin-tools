/**
 * CSS colors (CSS Color Module Level 4) in sRGB: hex, rgb(), hsl(), hwb(), oklch(), oklab() and the
 * 148 named colors. Conversions follow the CSS Color 4 formulas; OKLab uses Björn Ottosson's matrices.
 */
export type Rgba = { r: number; g: number; b: number; alpha: number };
export type ColorErrorCode = 'empty' | 'invalid';

export class ColorInputError extends Error {
  constructor(readonly code: ColorErrorCode) { super(code); this.name = 'ColorInputError'; }
}

const packed = 'aliceblue:f0f8ff antiquewhite:faebd7 aqua:00ffff aquamarine:7fffd4 azure:f0ffff beige:f5f5dc bisque:ffe4c4 black:000000 blanchedalmond:ffebcd blue:0000ff blueviolet:8a2be2 brown:a52a2a burlywood:deb887 cadetblue:5f9ea0 chartreuse:7fff00 chocolate:d2691e coral:ff7f50 cornflowerblue:6495ed cornsilk:fff8dc crimson:dc143c cyan:00ffff darkblue:00008b darkcyan:008b8b darkgoldenrod:b8860b darkgray:a9a9a9 darkgreen:006400 darkgrey:a9a9a9 darkkhaki:bdb76b darkmagenta:8b008b darkolivegreen:556b2f darkorange:ff8c00 darkorchid:9932cc darkred:8b0000 darksalmon:e9967a darkseagreen:8fbc8f darkslateblue:483d8b darkslategray:2f4f4f darkslategrey:2f4f4f darkturquoise:00ced1 darkviolet:9400d3 deeppink:ff1493 deepskyblue:00bfff dimgray:696969 dimgrey:696969 dodgerblue:1e90ff firebrick:b22222 floralwhite:fffaf0 forestgreen:228b22 fuchsia:ff00ff gainsboro:dcdcdc ghostwhite:f8f8ff gold:ffd700 goldenrod:daa520 gray:808080 green:008000 greenyellow:adff2f grey:808080 honeydew:f0fff0 hotpink:ff69b4 indianred:cd5c5c indigo:4b0082 ivory:fffff0 khaki:f0e68c lavender:e6e6fa lavenderblush:fff0f5 lawngreen:7cfc00 lemonchiffon:fffacd lightblue:add8e6 lightcoral:f08080 lightcyan:e0ffff lightgoldenrodyellow:fafad2 lightgray:d3d3d3 lightgreen:90ee90 lightgrey:d3d3d3 lightpink:ffb6c1 lightsalmon:ffa07a lightseagreen:20b2aa lightskyblue:87cefa lightslategray:778899 lightslategrey:778899 lightsteelblue:b0c4de lightyellow:ffffe0 lime:00ff00 limegreen:32cd32 linen:faf0e6 magenta:ff00ff maroon:800000 mediumaquamarine:66cdaa mediumblue:0000cd mediumorchid:ba55d3 mediumpurple:9370db mediumseagreen:3cb371 mediumslateblue:7b68ee mediumspringgreen:00fa9a mediumturquoise:48d1cc mediumvioletred:c71585 midnightblue:191970 mintcream:f5fffa mistyrose:ffe4e1 moccasin:ffe4b5 navajowhite:ffdead navy:000080 oldlace:fdf5e6 olive:808000 olivedrab:6b8e23 orange:ffa500 orangered:ff4500 orchid:da70d6 palegoldenrod:eee8aa palegreen:98fb98 paleturquoise:afeeee palevioletred:db7093 papayawhip:ffefd5 peachpuff:ffdab9 peru:cd853f pink:ffc0cb plum:dda0dd powderblue:b0e0e6 purple:800080 rebeccapurple:663399 red:ff0000 rosybrown:bc8f8f royalblue:4169e1 saddlebrown:8b4513 salmon:fa8072 sandybrown:f4a460 seagreen:2e8b57 seashell:fff5ee sienna:a0522d silver:c0c0c0 skyblue:87ceeb slateblue:6a5acd slategray:708090 slategrey:708090 snow:fffafa springgreen:00ff7f steelblue:4682b4 tan:d2b48c teal:008080 thistle:d8bfd8 tomato:ff6347 turquoise:40e0d0 violet:ee82ee wheat:f5deb3 white:ffffff whitesmoke:f5f5f5 yellow:ffff00 yellowgreen:9acd32';
export const namedColors: ReadonlyMap<string, string> = new Map(packed.split(' ').map((entry) => {
  const [name, hex] = entry.split(':');
  return [name, hex];
}));

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const number = String.raw`[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?`;

function fromHex(hex: string): Rgba | undefined {
  const digits = hex.length <= 4 ? hex.replace(/./g, '$&$&') : hex;
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(digits)) return undefined;
  const channel = (at: number) => parseInt(digits.slice(at, at + 2), 16);
  return { r: channel(0) / 255, g: channel(2) / 255, b: channel(4) / 255, alpha: digits.length === 8 ? channel(6) / 255 : 1 };
}

/** One argument of a CSS color function: a number, a percentage, an angle or `none`. */
type Arg = { value: number; unit: '' | '%' | 'deg' | 'rad' | 'grad' | 'turn' };

function args(body: string): { values: Arg[]; alpha?: Arg } | undefined {
  const legacy = body.includes(',');
  const [main, slash] = legacy ? [body, undefined] : body.split('/');
  const parts = (legacy ? main.split(',') : main.trim().split(/\s+/)).map((part) => part.trim());
  let alphaPart = slash?.trim();
  if (legacy && parts.length === 4) alphaPart = parts.pop();
  const parse = (part: string | undefined): Arg | undefined => {
    if (part === undefined) return undefined;
    if (part.toLowerCase() === 'none') return { value: 0, unit: '' };
    const match = new RegExp('^(' + number + ')(%|deg|rad|grad|turn)?$', 'i').exec(part);
    return match ? { value: Number(match[1]), unit: (match[2]?.toLowerCase() ?? '') as Arg['unit'] } : undefined;
  };
  const values = parts.map(parse);
  if (values.length !== 3 || values.some((value) => !value)) return undefined;
  const alpha = parse(alphaPart);
  if (alphaPart !== undefined && !alpha) return undefined;
  return { values: values as Arg[], alpha };
}

const alphaOf = (arg?: Arg) => arg ? clamp(arg.unit === '%' ? arg.value / 100 : arg.value) : 1;
const hueOf = ({ value, unit }: Arg) => {
  const degrees = unit === 'rad' ? value * 180 / Math.PI : unit === 'grad' ? value * 0.9 : unit === 'turn' ? value * 360 : value;
  return ((degrees % 360) + 360) % 360;
};

export function hslToRgb(h: number, s: number, l: number) {
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return { r: f(0), g: f(8), b: f(4) };
}

function hwbToRgb(h: number, white: number, black: number) {
  if (white + black >= 1) { const gray = white / (white + black); return { r: gray, g: gray, b: gray }; }
  const { r, g, b } = hslToRgb(h, 1, 0.5);
  const scale = (channel: number) => channel * (1 - white - black) + white;
  return { r: scale(r), g: scale(g), b: scale(b) };
}

const toLinear = (c: number) => Math.abs(c) <= 0.04045 ? c / 12.92 : Math.sign(c) * ((Math.abs(c) + 0.055) / 1.055) ** 2.4;
const fromLinear = (c: number) => Math.abs(c) <= 0.0031308 ? c * 12.92 : Math.sign(c) * (1.055 * Math.abs(c) ** (1 / 2.4) - 0.055);

export function oklabToRgb(L: number, a: number, b: number) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return {
    r: fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s),
  };
}

export function rgbToOklab({ r, g, b }: { r: number; g: number; b: number }) {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return {
    L: 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  };
}

export type ParsedColor = { color: Rgba; /** The input was outside sRGB and was clipped. */ clipped: boolean };

export function parseColor(input: string): ParsedColor {
  const text = input.trim().toLowerCase();
  if (!text) throw new ColorInputError('empty');
  let rgb: { r: number; g: number; b: number } | undefined;
  let alpha = 1;
  if (text === 'transparent') return { color: { r: 0, g: 0, b: 0, alpha: 0 }, clipped: false };
  const named = namedColors.get(text);
  const hex = named ?? (/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(text)?.[1]);
  if (hex) {
    const color = fromHex(hex);
    if (color) return { color, clipped: false };
  }
  const call = /^(rgba?|hsla?|hwb|oklch|oklab)\((.*)\)$/.exec(text);
  const parsed = call && args(call[2]);
  if (!call || !parsed) throw new ColorInputError('invalid');
  const [x, y, z] = parsed.values;
  alpha = alphaOf(parsed.alpha);
  const fraction = (arg: Arg, scale: number) => arg.unit === '%' ? arg.value / 100 : arg.value / scale;
  switch (call[1]) {
    case 'rgb': case 'rgba':
      rgb = { r: fraction(x, 255), g: fraction(y, 255), b: fraction(z, 255) };
      break;
    case 'hsl': case 'hsla':
      rgb = hslToRgb(hueOf(x), clamp(fraction(y, 100)), clamp(fraction(z, 100)));
      break;
    case 'hwb':
      rgb = hwbToRgb(hueOf(x), clamp(fraction(y, 100)), clamp(fraction(z, 100)));
      break;
    case 'oklch': {
      const L = fraction(x, 1);
      const C = y.unit === '%' ? y.value / 100 * 0.4 : y.value;
      const h = hueOf(z) * Math.PI / 180;
      rgb = oklabToRgb(L, C * Math.cos(h), C * Math.sin(h));
      break;
    }
    case 'oklab':
      rgb = oklabToRgb(fraction(x, 1), y.unit === '%' ? y.value / 100 * 0.4 : y.value, z.unit === '%' ? z.value / 100 * 0.4 : z.value);
      break;
  }
  const { r, g, b } = rgb!;
  const clipped = [r, g, b].some((channel) => channel < -0.0005 || channel > 1.0005);
  return { color: { r: clamp(r), g: clamp(g), b: clamp(b), alpha }, clipped };
}

const round = (value: number, digits = 0) => {
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
};
const byte = (channel: number) => Math.round(clamp(channel) * 255);

export function rgbToHsl({ r, g, b }: Rgba) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: undefined, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}

/** CSS strings for each format; the hue of a gray is `none`, as CSS Color 4 serializes it. */
export function formatColor(color: Rgba) {
  const { r, g, b, alpha } = color;
  const hasAlpha = alpha < 1;
  const alphaText = hasAlpha ? ' / ' + round(alpha, 3) : '';
  const hex = '#' + [r, g, b, ...(hasAlpha ? [alpha] : [])].map((channel) => byte(channel).toString(16).padStart(2, '0')).join('').toUpperCase();
  const hsl = rgbToHsl(color);
  const hue = (h: number | undefined) => h === undefined ? 'none' : String(round(h, 1) % 360);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lab = rgbToOklab(color);
  const chroma = Math.hypot(lab.a, lab.b);
  const labHue = chroma < 0.0002 ? undefined : (Math.atan2(lab.b, lab.a) * 180 / Math.PI + 360) % 360;
  const k = 1 - max;
  const cmyk = k >= 1 ? [0, 0, 0, 100] : [(1 - r - k) / (1 - k), (1 - g - k) / (1 - k), (1 - b - k) / (1 - k), k].map((part) => round(part * 100));
  return {
    hex,
    rgb: 'rgb(' + [r, g, b].map(byte).join(' ') + alphaText + ')',
    hsl: 'hsl(' + hue(hsl.h) + ' ' + round(hsl.s * 100, 1) + '% ' + round(hsl.l * 100, 1) + '%' + alphaText + ')',
    hwb: 'hwb(' + hue(hsl.h) + ' ' + round(min * 100, 1) + '% ' + round((1 - max) * 100, 1) + '%' + alphaText + ')',
    oklch: 'oklch(' + round(lab.L * 100, 2) + '% ' + round(chroma, 4) + ' ' + hue(labHue) + alphaText + ')',
    cmyk: 'cmyk(' + cmyk.map((part) => part + '%').join(' ') + ')',
  };
}

/** WCAG 2.2 relative luminance and contrast ratio. */
export function luminance({ r, g, b }: { r: number; g: number; b: number }) {
  const linear = (c: number) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

export function contrastRatio(a: { r: number; g: number; b: number }, b: { r: number; g: number; b: number }) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** Pass levels for normal text: AAA ≥ 7, AA ≥ 4.5, AA large text ≥ 3. */
export function contrastLevel(ratio: number): 'aaa' | 'aa' | 'aaLarge' | 'fail' {
  return ratio >= 7 ? 'aaa' : ratio >= 4.5 ? 'aa' : ratio >= 3 ? 'aaLarge' : 'fail';
}
