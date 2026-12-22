import { InputError } from '../quick-tool/types.ts';

/** Seconds from `90`, `1:30` or `1:02:03.5`; undefined when blank. */
export function parseTime(text: string | undefined): number | undefined {
  const clean = (text ?? '').trim().replace(',', '.');
  if (!clean) return undefined;
  if (!/^(\d+:){0,2}\d+(\.\d*)?$/.test(clean)) throw new InputError(`“${text}” is not a time. Write for example 1:30 or 90.5.`, `“${text}” không phải thời gian. Hãy viết như 1:30 hoặc 90.5.`);
  return clean.split(':').reduce((total, part) => total * 60 + Number(part), 0);
}
/** `1:05.25`; hundredths only when there are some. */
export function formatTime(seconds: number) {
  const total = Math.max(0, Math.round(seconds * 100)), rest = total % 100, whole = Math.floor(total / 100), hours = Math.floor(whole / 3600), minutes = Math.floor(whole / 60) % 60;
  return (hours ? hours + ':' + String(minutes).padStart(2, '0') : String(minutes)) + ':' + String(whole % 60).padStart(2, '0') + (rest ? '.' + String(rest).padStart(2, '0').replace(/0$/, '') : '');
}
/** Checked start and end of a part of something `duration` seconds long. */
export function parsePart(start: string | undefined, end: string | undefined, duration: number) {
  const from = parseTime(start) ?? 0, to = Math.min(parseTime(end) ?? duration, duration);
  if (from >= duration) throw new InputError(`The start is after the end of the file (${formatTime(duration)}).`, `Điểm bắt đầu nằm sau khi tệp kết thúc (${formatTime(duration)}).`);
  if (to <= from) throw new InputError('The end must be after the start.', 'Điểm kết thúc phải sau điểm bắt đầu.');
  return { from, to };
}
