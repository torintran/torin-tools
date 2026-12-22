import { InputError } from '../../shared/quick-tool/types.ts';

export const isZone = (zone: string) => { try { new Intl.DateTimeFormat('en', { timeZone: zone }); return true; } catch { return false; } };
/** Offset from UTC in minutes at one moment. */
export function offsetAt(time: number, zone: string) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(time).map(({ type, value }) => [type, Number(value)]));
  return Math.round((Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - Math.floor(time / 1000) * 1000) / 60_000);
}
/**
 * Moment of a wall-clock time in a zone. A time that happens twice (clocks go back) means its first
 * occurrence; one that never happens (clocks go forward) moves on by the skipped hour. Both are reported.
 */
export function fromWallTime(value: string, zone: string): { time: number; problem?: 'twice' | 'skipped' } {
  const wall = Date.parse(value + 'Z');
  if (!Number.isFinite(wall)) throw new InputError('Enter a valid date and time.', 'Hãy nhập ngày giờ hợp lệ.');
  const offsets = [offsetAt(wall - 86_400_000, zone), offsetAt(wall + 86_400_000, zone)];
  const valid = [...new Set(offsets)].map((offset) => ({ offset, time: wall - offset * 60_000 })).filter(({ offset, time }) => offsetAt(time, zone) === offset).sort((a, b) => a.time - b.time);
  if (!valid.length) return { time: wall - offsets[0] * 60_000, problem: 'skipped' };
  return { time: valid[0].time, problem: valid.length > 1 ? 'twice' : undefined };
}
export const formatOffset = (minutes: number) => 'UTC' + (minutes < 0 ? '−' : '+') + String(Math.floor(Math.abs(minutes) / 60)).padStart(2, '0') + ':' + String(Math.abs(minutes) % 60).padStart(2, '0');
export const isoWithOffset = (time: number, minutes: number) => new Date(time + minutes * 60_000).toISOString().replace(/\.\d+Z$/, '') + formatOffset(minutes).slice(3).replace('−', '-');
