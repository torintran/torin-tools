import { Cron } from 'croner';
import cronstrue from 'cronstrue';
import 'cronstrue/locales/vi';

/**
 * Cron expressions: 5 fields (minute hour day month weekday, as in Vixie cron and crontab),
 * 6 fields with seconds first, the @yearly/@monthly/@weekly/@daily/@hourly macros and the
 * Quartz-style L, W, # and ? characters. Next runs come from croner, the wording from cronstrue.
 */
export const maxInputLength = 200;
export const searchYears = 5;

export type CronErrorCode = 'empty' | 'tooLong' | 'parts' | 'reboot' | 'step' | 'range' | 'value' | 'invalid';

export class CronInputError extends Error {
  constructor(readonly code: CronErrorCode, readonly detail?: string) { super(code); this.name = 'CronInputError'; }
}

export const macros: Readonly<Record<string, string>> = {
  '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *', '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@hourly': '0 * * * *',
};

export type FieldName = 'second' | 'minute' | 'hour' | 'day' | 'month' | 'weekday';
export const fieldRanges: Readonly<Record<FieldName, string>> = {
  second: '0–59', minute: '0–59', hour: '0–23', day: '1–31, L, W', month: '1–12, JAN–DEC', weekday: '0–7, SUN–SAT, L, #',
};

export type CronField = { name: FieldName; value: string };
export type CronInfo = {
  /** The expression with a macro expanded. */
  expanded: string;
  fields: CronField[];
  hasSeconds: boolean;
  /** Both day of month and day of week are restricted, so OR vs AND matters. */
  dayConflict: boolean;
};

export function parseCron(input: string): CronInfo {
  const text = input.trim().replace(/\s+/g, ' ');
  if (!text) throw new CronInputError('empty');
  if (text.length > maxInputLength) throw new CronInputError('tooLong');
  if (text.toLowerCase() === '@reboot') throw new CronInputError('reboot');
  const expanded = macros[text.toLowerCase()] ?? text;
  const parts = expanded.split(' ');
  if (parts.length !== 5 && parts.length !== 6) throw new CronInputError('parts', String(parts.length));
  try {
    new Cron(expanded, { mode: '5-or-6-parts', paused: true });
  } catch (error) {
    const message = error instanceof Error ? error.message.replace(/^CronPattern: /, '') : String(error);
    if (/stepping/i.test(message)) throw new CronInputError('step', message);
    if (/larger than/i.test(message)) throw new CronInputError('range', message);
    if (/invalid value|out of range/i.test(message)) throw new CronInputError('value', message);
    throw new CronInputError('invalid', message);
  }
  const names: FieldName[] = parts.length === 6
    ? ['second', 'minute', 'hour', 'day', 'month', 'weekday']
    : ['minute', 'hour', 'day', 'month', 'weekday'];
  const fields = names.map((name, index) => ({ name, value: parts[index] }));
  const restricted = (value: string) => value !== '*' && value !== '?';
  return {
    expanded,
    fields,
    hasSeconds: parts.length === 6,
    dayConflict: restricted(fields.find((field) => field.name === 'day')!.value)
      && restricted(fields.find((field) => field.name === 'weekday')!.value),
  };
}

/**
 * Next run times after `from`, in `timezone` (an IANA name; undefined means this device's zone).
 * `matchBoth` uses AND for day of month and day of week; cron's classic behavior is OR.
 * Searches at most `searchYears` years ahead, so an impossible date such as 30 February gives [].
 */
export function nextRuns(expanded: string, count: number, from: Date, timezone?: string, matchBoth = false): Date[] {
  const stopAt = new Date(from);
  stopAt.setFullYear(stopAt.getFullYear() + searchYears);
  const job = new Cron(expanded, { mode: '5-or-6-parts', paused: true, timezone, domAndDow: matchBoth, stopAt });
  return job.nextRuns(count, from);
}

export function describeCron(expanded: string, locale: 'en' | 'vi') {
  try {
    const text = cronstrue.toString(expanded, { locale, use24HourTimeFormat: true, verbose: false, throwExceptionOnParseError: true });
    // cronstrue's Vietnamese reads "vào 30 ngày trong tháng" (30 days) and "và hơn Thứ 2"; say "day 30" and "or".
    return locale === 'vi' ? text.replace(/vào (\d+) ngày trong tháng/g, 'vào ngày $1 của tháng').replace(/và hơn /g, 'hoặc vào ') : text;
  } catch {
    return undefined;
  }
}

/** Whether the zone changes its UTC offset during the year (daylight saving time). */
export function observesDst(timezone: string | undefined, year: number) {
  const offset = (month: number) => {
    const date = new Date(Date.UTC(year, month, 1, 12));
    const part = new Intl.DateTimeFormat('en-US', { timeZone: timezone, timeZoneName: 'longOffset' })
      .formatToParts(date).find(({ type }) => type === 'timeZoneName')?.value;
    return part;
  };
  return offset(0) !== offset(6);
}

export function isTimeZone(name: string) {
  try { new Intl.DateTimeFormat('en-US', { timeZone: name }); return true; } catch { return false; }
}
