import type { Field, L } from './types.ts';

/** A number the user brings: blank at first, with an example. */
export const number = (id: string, label: L, example: string, more: Partial<Field> = {}): Field => ({ id, kind: 'number', label, example, ...more });
/** A number with a sensible starting value. */
export const setting = (id: string, label: L, initial: string, more: Partial<Field> = {}): Field => ({ id, kind: 'number', label, initial, ...more });
export const date = (id: string, label: L, example: string, more: Partial<Field> = {}): Field => ({ id, kind: 'date', label, example, ...more });
export const percent = '%';
export const years: L = ['years', 'năm'];
