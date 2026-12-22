import type { Field, L, Mode } from '../../shared/quick-tool/types.ts';

const color = (id: string, label: L, initial: string): Field => ({ id, kind: 'color', label, initial });
const range = (id: string, label: L, initial: number, min: number, max: number, unit?: L, step?: number): Field => ({ id, kind: 'range', label, initial: String(initial), min, max, unit, step });
const select = (id: string, label: L, options: NonNullable<Field['options']>, initial?: string): Field => ({ id, kind: 'select', label, options, initial });
const stage = 'width:100%;height:240px;border-radius:10px;';
const seedField = range('seed', ['Variation', 'Biến thể'], 7, 1, 100);
/** Repeatable pseudo-random numbers from the variation number, so a design can be found again. */
export function sequence(seed: number) {
  let state = seed * 2_654_435_761 >>> 0;
  return () => { state = state + 0x6d2b79f5 >>> 0; let value = Math.imul(state ^ state >>> 15, state | 1); value ^= value + Math.imul(value ^ value >>> 7, value | 61); return ((value ^ value >>> 14) >>> 0) / 4_294_967_296; };
}
/** Colour typed by hand may be unfinished; only full hex colours reach CSS and SVG. */
export const hex = (value: string) => /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value) ? value.toLowerCase() : '#000000';

export const modes: readonly Mode[] = [
  { id: 'css-gradient-generator', fields: [select('type', ['Type', 'Kiểu'], [['linear', ['Linear', 'Tuyến tính']], ['radial', ['Radial', 'Tròn']], ['conic', ['Conic', 'Nón']]]), color('a', ['First color', 'Màu đầu'], '#103d35'), color('b', ['Middle color', 'Màu giữa'], '#3f8f78'), color('c', ['Last color', 'Màu cuối'], '#f2c14e'), range('angle', ['Angle', 'Góc'], 120, 0, 360, '°', 5), range('middle', ['Middle at', 'Vị trí màu giữa'], 50, 0, 100, '%')],
    run: (values) => {
      const stops = `${hex(values.a)} 0%, ${hex(values.b)} ${values.middle}%, ${hex(values.c)} 100%`;
      const image = values.type === 'linear' ? `linear-gradient(${values.angle}deg, ${stops})` : values.type === 'radial' ? `radial-gradient(circle at center, ${stops})` : `conic-gradient(from ${values.angle}deg, ${stops})`;
      return { text: `background: ${image};`, preview: { css: stage + 'background:' + image } };
    } },
  { id: 'mesh-gradient-generator', fields: [color('a', ['Color 1', 'Màu 1'], '#f2c14e'), color('b', ['Color 2', 'Màu 2'], '#3f8f78'), color('c', ['Color 3', 'Màu 3'], '#e07a5f'), color('d', ['Color 4', 'Màu 4'], '#81b2d9'), color('base', ['Background', 'Nền'], '#103d35'), range('spread', ['Spread', 'Độ lan'], 55, 20, 90, '%'), seedField],
    run: (values) => {
      const next = sequence(Number(values.seed)), layers = ['a', 'b', 'c', 'd'].map((id) => `radial-gradient(at ${Math.round(next() * 100)}% ${Math.round(next() * 100)}%, ${hex(values[id])} 0px, transparent ${values.spread}%)`);
      return { text: `background-color: ${hex(values.base)};\nbackground-image:\n  ${layers.join(',\n  ')};`, preview: { css: `${stage}background-color:${hex(values.base)};background-image:${layers.join(',')}` } };
    } },
  { id: 'css-pattern-generator', fields: [select('pattern', ['Pattern', 'Họa tiết'], [['dots', ['Dots', 'Chấm']], ['grid', ['Grid', 'Lưới']], ['stripes', ['Diagonal stripes', 'Sọc chéo']], ['checks', ['Checks', 'Ca rô']], ['zigzag', ['Zigzag', 'Dích dắc']], ['rings', ['Rings', 'Vòng tròn']]]), color('front', ['Pattern color', 'Màu họa tiết'], '#3f8f78'), color('back', ['Background', 'Nền'], '#f7f3ea'), range('size', ['Size', 'Kích thước'], 24, 6, 100, 'px'), range('line', ['Thickness', 'Độ dày'], 2, 1, 20, 'px')],
    run: (values) => {
      const front = hex(values.front), back = hex(values.back), size = Number(values.size), line = Math.min(Number(values.line), size / 2);
      const styles: Record<string, string[]> = {
        dots: [`background-image: radial-gradient(${front} ${line}px, transparent ${line + .5}px)`, `background-size: ${size}px ${size}px`],
        grid: [`background-image: linear-gradient(${front} ${line}px, transparent ${line}px), linear-gradient(90deg, ${front} ${line}px, transparent ${line}px)`, `background-size: ${size}px ${size}px`],
        stripes: [`background-image: repeating-linear-gradient(45deg, ${front} 0 ${line}px, transparent ${line}px ${size}px)`],
        checks: [`background-image: repeating-conic-gradient(${front} 0 25%, transparent 0 50%)`, `background-size: ${size}px ${size}px`],
        zigzag: [`background-image: linear-gradient(135deg, ${front} 25%, transparent 25%), linear-gradient(225deg, ${front} 25%, transparent 25%)`, `background-size: ${size}px ${size}px`],
        rings: [`background-image: repeating-radial-gradient(circle at center, ${front} 0 ${line}px, transparent ${line}px ${size}px)`],
      };
      const css = [`background-color: ${back}`, ...styles[values.pattern]];
      return { text: css.join(';\n') + ';', preview: { css: stage + css.join(';') } };
    } },
  { id: 'noise-texture-generator', fields: [color('color', ['Background', 'Nền'], '#3f8f78'), range('frequency', ['Grain size', 'Cỡ hạt'], 0.8, 0.05, 1.5, undefined, 0.05), range('strength', ['Strength', 'Độ mạnh'], 35, 5, 100, '%'), select('size', ['Tile size', 'Cỡ ô'], [['256', '256 px'], ['512', '512 px'], ['1024', '1024 px']]), seedField],
    run: (values) => {
      const size = values.size;
      const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="${values.frequency}" numOctaves="3" seed="${values.seed}" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="100%" height="100%" fill="${hex(values.color)}"/><rect width="100%" height="100%" filter="url(#n)" opacity="${Number(values.strength) / 100}"/></svg>`;
      return { svg: { markup, name: 'noise', alt: ['Noise texture', 'Họa tiết nhiễu'] }, text: markup, note: ['The tile repeats without a visible edge.', 'Ô lặp lại không lộ đường nối.'] };
    } },
  { id: 'wave-generator', fields: [color('color', ['Color', 'Màu'], '#103d35'), range('waves', ['Waves', 'Số sóng'], 3, 1, 10), range('height', ['Height', 'Chiều cao'], 60, 10, 100, '%'), range('layers', ['Layers', 'Số lớp'], 3, 1, 5), select('side', ['Side', 'Cạnh'], [['bottom', ['Bottom', 'Dưới']], ['top', ['Top', 'Trên']]]), seedField],
    run: (values) => {
      const width = 1440, height = 320, next = sequence(Number(values.seed)), waves = Number(values.waves), layers = Number(values.layers);
      const paths = Array.from({ length: layers }, (_, layer) => {
        const level = height - height * Number(values.height) / 100 * (.95 - layer * .6 / layers), swing = height * .13, step = width / waves;
        const points = Array.from({ length: waves + 1 }, () => level + (next() - .5) * 2 * swing);
        const curve = points.slice(1).map((y, index) => `C${Math.round(step * (index + .5))} ${Math.round(points[index])} ${Math.round(step * (index + .5))} ${Math.round(y)} ${Math.round(step * (index + 1))} ${Math.round(y)}`).join('');
        return `<path fill="${hex(values.color)}" fill-opacity="${Number(((layer + 1) / layers).toFixed(2))}" d="M0 ${Math.round(points[0])}${curve}V${height}H0z"/>`;
      });
      const markup = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">${values.side === 'top' ? `<g transform="matrix(1 0 0 -1 0 ${height})">${paths.join('')}</g>` : paths.join('')}</svg>`;
      return { svg: { markup, name: 'wave', alt: ['Wave shape', 'Hình sóng'] }, text: markup };
    } },
];
