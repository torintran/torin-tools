import { InputError } from '../quick-tool/types.ts';

const bad = (part: string) => new InputError(`“${part}” is not a page or range. Write for example 1-3, 5, 8-.`, `“${part}” không phải trang hoặc khoảng trang. Hãy viết như 1-3, 5, 8-.`);
/** Page numbers from text such as `1-3, 5, 8-`, `odd`, `even` or `last`, as indices from 0 in the order written. Blank means every page. */
export function parsePages(text: string, count: number): number[] {
  const all = Array.from({ length: count }, (_, index) => index), parts = text.toLowerCase().split(/[,;\s]+(?![-–])/).filter(Boolean);
  if (!parts.length) return all;
  return parts.flatMap((part) => {
    if (part === 'odd' || part === 'lẻ') return all.filter((index) => index % 2 === 0);
    if (part === 'even' || part === 'chẵn') return all.filter((index) => index % 2 === 1);
    if (part === 'last' || part === 'cuối') return [count - 1];
    const range = /^(\d*)\s*([-–]?)\s*(\d*)$/.exec(part);
    if (!range || (!range[1] && !range[3])) throw bad(part);
    const from = range[1] ? Number(range[1]) : 1, to = range[2] ? range[3] ? Number(range[3]) : count : from;
    for (const page of [from, to]) if (page < 1 || page > count) throw new InputError(`Page ${page} does not exist. This PDF has ${count} pages.`, `Không có trang ${page}. PDF này có ${count} trang.`);
    return from <= to ? all.slice(from - 1, to) : all.slice(to - 1, from).reverse();
  });
}
/** Shortest text for a set of page indices: `1-3, 5`. */
export function formatPages(indices: readonly number[]) {
  const parts: string[] = [];
  for (let at = 0; at < indices.length;) {
    let end = at;
    while (indices[end + 1] === indices[end] + 1) end++;
    parts.push(end > at ? `${indices[at] + 1}-${indices[end] + 1}` : String(indices[at] + 1));
    at = end + 1;
  }
  return parts.join(', ');
}
export type Placed = { page: number; turn: number };
/** New page order with quarter turns: `3, 1r90, 2`. */
export function parseOrder(text: string, count: number): Placed[] {
  if (!text.trim()) return Array.from({ length: count }, (_, page) => ({ page, turn: 0 }));
  return text.split(/[,;\s]+/).filter(Boolean).flatMap((part) => {
    const turned = /^(\d+)r(90|180|270)$/i.exec(part);
    return turned ? [{ page: parsePages(turned[1], count)[0], turn: Number(turned[2]) }] : parsePages(part, count).map((page) => ({ page, turn: 0 }));
  });
}
export const formatOrder = (order: readonly Placed[]) => order.map(({ page, turn }) => page + 1 + (turn ? 'r' + turn : '')).join(', ');

/** Order of page indices for a folded booklet, two to a side; -1 is a blank. */
export function bookletOrder(count: number) {
  const total = Math.ceil(count / 4) * 4, at = (index: number) => index < count ? index : -1, order: number[] = [];
  for (let sheet = 0; sheet < total / 4; sheet++) order.push(at(total - 1 - sheet * 2), at(sheet * 2), at(sheet * 2 + 1), at(total - 2 - sheet * 2));
  return order;
}
