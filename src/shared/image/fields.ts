import type { Field, L, Values } from '../quick-tool/types.ts';
import { formatOf, type Format } from './files.ts';

export const range = (id: string, label: L, initial: number, min: number, max: number, unit: L = '', step = 1): Field => ({ id, kind: 'range', label, initial: String(initial), min, max, unit, step });
export const color = (id: string, label: L, initial: string): Field => ({ id, kind: 'color', label, initial });
export const select = (id: string, label: L, options: NonNullable<Field['options']>, initial?: string): Field => ({ id, kind: 'select', label, options, initial });
export const check = (id: string, label: L, on = false): Field => ({ id, kind: 'check', label, initial: on ? '1' : '0' });
export const number = (id: string, label: L, initial: string, min: number, max: number, unit: L = 'px', optional = false): Field => ({ id, kind: 'number', label, initial, min, max, unit, optional });
export const text = (id: string, label: L, example: L, optional = false, initial?: string): Field => ({ id, kind: 'text', label, example, optional, initial });

export const quality = range('quality', ['Quality', 'Chất lượng'], 85, 10, 100, '%');
export const output = select('format', ['Save as', 'Lưu dạng'], [['same', ['Same as the original', 'Giữ như ảnh gốc']], ['png', 'PNG'], ['jpeg', 'JPG'], ['webp', 'WebP']]);
export const outputFormat = (values: Values, file: File) => values.format === 'same' || !values.format ? formatOf(file) : values.format as Format;
/** Formats with transparency only. */
export const clearOutput = select('format', ['Save as', 'Lưu dạng'], [['png', 'PNG'], ['webp', 'WebP']]);
export const pictureHint: L = ['JPG, PNG, WebP, AVIF, GIF, BMP or SVG. You can also paste a picture. Files never leave your browser.', 'JPG, PNG, WebP, AVIF, GIF, BMP hoặc SVG. Bạn cũng có thể dán ảnh. Tệp không rời khỏi trình duyệt.'];
/** Colour a user typed, or black while it is being typed. */
export const paint = (value: string) => /^#?([\da-f]{3}|[\da-f]{6})$/i.test(value.trim()) ? '#' + value.trim().replace('#', '') : '#000000';
