import type { Locale } from '../../i18n/locales.ts';

/**
 * A quick tool is a list of modes described as data: fields in, `run`, results out. The shared view
 * (view.tsx) draws the form, results, copy buttons, example, errors and history, so a calculator or a
 * text transform is only its logic. Each mode has its own page: the mode with the tool's own ID opens at
 * `/<tool>/`, every other mode at `/<mode>/` (see `quickTool` in define.ts).
 */
export type L = string | readonly [en: string, vi: string];
export const maxTextLength = 500_000;
export type Values = Readonly<Record<string, string>>;

export type Field = {
  id: string;
  label: L;
  kind: 'number' | 'range' | 'text' | 'password' | 'area' | 'select' | 'check' | 'date' | 'datetime-local' | 'color' | /** Drawn signature, as a PNG data address. File tools only. */ 'drawing';
  /** Starting value. Use it for settings; data the user brings starts empty and gets an `example`. */
  initial?: string;
  /** Filled in by "Load example"; also the placeholder when `placeholder` is not set. */
  example?: L;
  placeholder?: L;
  hint?: L;
  unit?: L;
  options?: readonly (readonly [value: string, label: L])[];
  /** Blank is fine: `run` is called without it. */
  optional?: boolean;
  min?: number;
  max?: number;
  step?: number;
};

export type Row = readonly [label: L, value: string];
export type Output = {
  /** Text result, shown in the Output box. */
  text?: string;
  /** Labelled values. In a calculator the first one is the headline result. */
  rows?: readonly Row[];
  table?: { head: readonly L[]; rows: readonly (readonly string[])[] };
  note?: L;
  /** A generated picture, shown above the results with SVG and PNG download. `alt` describes it. */
  svg?: { markup: string; name: string; alt: L; /** PNG pixels per SVG unit, 4 if not set. */ pngScale?: number };
  /** A generated sound, with a player and a download. */
  sound?: { blob: Blob; name: string };
  /** Declarations applied to a sample element, for CSS generators. */
  preview?: { css: string; text?: string; backdrop?: string };
  /** Rendered document. The mode must escape or drop everything it did not write itself. */
  html?: string;
  /** Offers the text as a file. */
  file?: { name: string; type: string };
};

export type Context = {
  locale: Locale;
  t: (label: L) => string;
  /** Number for display in the user's language, up to `digits` decimals. */
  num: (value: number, digits?: number) => string;
  /** Two-decimal amount. */
  money: (value: number) => string;
};

export type Mode = {
  id: string;
  fields: readonly Field[];
  /** Makes new values on demand: shows a result on arrival and a Generate button instead of live updates. */
  generate?: boolean;
  /** With `generate`: every value is a setting, so changes apply at once and there is no Generate button. */
  live?: boolean;
  /** Runs again every second, for results that depend on the time. */
  tick?: boolean;
  /** Full-width result under the fields, for lookup tables. */
  wide?: boolean;
  /** Results are only rows or a table, so there is no Output text box. */
  textless?: boolean;
  run: (values: Values, context: Context) => Output | undefined | Promise<Output | undefined>;
};

/** An input problem to show the user, in both languages. */
export class InputError extends Error {
  readonly text: L;
  constructor(en: string, vi: string) {
    super(en);
    this.text = [en, vi];
  }
}

export const pick = (label: L, locale: Locale) => typeof label === 'string' ? label : label[locale === 'vi' ? 1 : 0];

export function createContext(locale: Locale): Context {
  const tag = locale === 'vi' ? 'vi-VN' : 'en-US';
  return {
    locale,
    t: (label) => pick(label, locale),
    num: (value, digits = 6) => {
      if (!Number.isFinite(value)) throw new InputError('The result is too large or undefined.', 'Kết quả quá lớn hoặc không xác định.');
      const size = Math.abs(value);
      if (size !== 0 && (size >= 1e15 || size < 10 ** -digits)) return value.toExponential(6).replace(/\.?0+e/, 'e');
      return new Intl.NumberFormat(tag, { maximumFractionDigits: digits }).format(value === 0 ? 0 : value);
    },
    money: (value) => {
      if (!Number.isFinite(value)) throw new InputError('The result is too large or undefined.', 'Kết quả quá lớn hoặc không xác định.');
      return new Intl.NumberFormat(tag, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
    },
  };
}

/** Starting values of a mode's fields. */
export function initialValues(mode: Pick<Mode, 'fields'>): Record<string, string> {
  return Object.fromEntries(mode.fields.map((field) => [field.id, field.initial ?? (field.kind === 'check' ? '0' : field.options?.[0][0] ?? '')]));
}

export function exampleValues(mode: Mode, locale: Locale): Record<string, string> {
  return Object.fromEntries(mode.fields.flatMap((field) => field.example === undefined ? [] : [[field.id, pick(field.example, locale)]]));
}

/**
 * Runs a mode: nothing while a required field is blank, the range error of the first number out of
 * bounds, or the result. Used by the view and by the unit tests.
 */
export function runMode(mode: Mode, values: Values, context: Context): Output | undefined | Promise<Output | undefined> {
  return isComplete(mode.fields, values) ? mode.run(values, context) : undefined;
}

/** False while a required field is blank; throws the range error of the first number out of bounds. */
export function isComplete(fields: readonly Field[], values: Values): boolean {
  for (const field of fields) {
    const value = values[field.id] ?? '';
    if (!value.trim()) {
      if (field.optional || field.kind === 'check') continue;
      return false;
    }
    if (field.kind !== 'number' && field.kind !== 'range') continue;
    const number = Number(value);
    const name = [pick(field.label, 'en'), pick(field.label, 'vi')] as const;
    if (!Number.isFinite(number)) throw new InputError(`${name[0]}: enter a number.`, `${name[1]}: hãy nhập một số.`);
    if (field.min !== undefined && number < field.min) throw new InputError(`${name[0]} must be at least ${field.min}.`, `${name[1]} phải từ ${field.min} trở lên.`);
    if (field.max !== undefined && number > field.max) throw new InputError(`${name[0]} must be at most ${field.max}.`, `${name[1]} tối đa là ${field.max}.`);
  }
  return true;
}
