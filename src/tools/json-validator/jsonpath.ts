import { InputError } from '../../shared/quick-tool/types.ts';
import type { Json } from './modes.ts';

export type Found = { path: string; value: Json };
type Selector = (item: Found, root: Json) => Found[];
const isObject = (value: Json | undefined): value is { [key: string]: Json } => typeof value === 'object' && value !== null && !Array.isArray(value);
const child = (path: string, key: string | number) => `${path}[${typeof key === 'number' ? key : `'${key.replace(/[\\']/g, '\\$&')}'`}]`;
const children = ({ path, value }: Found): Found[] => Array.isArray(value) ? value.map((item, index) => ({ path: child(path, index), value: item })) : isObject(value) ? Object.keys(value).map((key) => ({ path: child(path, key), value: value[key] })) : [];
const tree = (item: Found): Found[] => [item, ...children(item).flatMap(tree)];
const byName = (key: string): Selector => ({ path, value }) => isObject(value) && Object.hasOwn(value, key) ? [{ path: child(path, key), value: value[key] }] : [];

/**
 * JSONPath (RFC 9535): names, wildcards, `..`, indexes, slices, unions and filters with comparisons,
 * `&&`, `||`, `!` and existence tests. Functions such as length() are not part of it. Nothing is evaluated as code.
 */
export function queryJson(root: Json, query: string): Found[] {
  let at = 0;
  const fail = (): never => { throw new InputError(`The path stops making sense at character ${at + 1}.`, `Đường dẫn không hợp lệ từ ký tự ${at + 1}.`); };
  const space = () => { while (/\s/.test(query[at] ?? '')) at++; };
  const take = (text: string) => { space(); if (!query.startsWith(text, at)) return false; at += text.length; return true; };
  const need = (text: string) => { if (!take(text)) fail(); };
  const token = (pattern: RegExp) => { space(); pattern.lastIndex = at; const match = pattern.exec(query)?.[0]; if (match) at += match.length; return match; };
  const name = /[\p{L}_$][\p{L}\p{M}\p{N}_$-]*/uy, integer = /-?\d+/y;
  function string() {
    const quote = query[at++];
    let text = '';
    while (query[at] !== quote) { if (query[at] === undefined) fail(); if (query[at] === '\\') at++; text += query[at++]; }
    at++;
    return text;
  }
  type Operand = (item: Found) => Json | undefined | Found[];
  function operand(): Operand {
    space();
    if (query[at] === '@' || query[at] === '$') {
      const fromRoot = query[at++] === '$', steps = segments();
      return (item) => steps.reduce((list, step) => list.flatMap((found) => step(found, root)), [fromRoot ? { path: '$', value: root } : item]);
    }
    if (query[at] === "'" || query[at] === '"') { const text = string(); return () => text; }
    const number = token(/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/y);
    if (number) return () => Number(number);
    const word = token(/true|false|null/y) ?? fail();
    return () => JSON.parse(word) as Json;
  }
  const single = (value: Json | undefined | Found[], isQuery: boolean) => isQuery ? (value as Found[]).length === 1 ? (value as Found[])[0].value : undefined : value as Json;
  function test(): (item: Found) => boolean {
    if (take('!')) { const inner = test(); return (item) => !inner(item); }
    if (take('(')) { const inner = either(); need(')'); return inner; }
    space();
    const leftQuery = '@$'.includes(query[at] ?? '?'), left = operand(), operator = token(/==|!=|<=|>=|<|>/y);
    if (!operator) { if (!leftQuery) fail(); return (item) => (left(item) as Found[]).length > 0; }
    space();
    const rightQuery = '@$'.includes(query[at] ?? '?'), right = operand();
    return (item) => {
      const a = single(left(item), leftQuery), b = single(right(item), rightQuery);
      const equal = JSON.stringify(a) === JSON.stringify(b), ordered = (typeof a === 'number' && typeof b === 'number') || (typeof a === 'string' && typeof b === 'string');
      return operator === '==' ? equal : operator === '!=' ? !equal : ordered && (operator[0] === '<' ? a < b : a > b) || (operator.length === 2 && equal && ordered);
    };
  }
  function both() { const list = [test()]; while (take('&&')) list.push(test()); return (item: Found) => list.every((check) => check(item)); }
  function either() { const list = [both()]; while (take('||')) list.push(both()); return (item: Found) => list.some((check) => check(item)); }
  function bracket(): Selector {
    const list: Selector[] = [];
    do {
      space();
      if (take('*')) list.push(children);
      else if (take('?')) { const check = either(); list.push((item) => children(item).filter(check)); }
      else if (query[at] === "'" || query[at] === '"') list.push(byName(string()));
      else {
        const start = token(integer);
        if (!take(':')) { if (!start) fail(); list.push(({ path, value }) => { const index = Array.isArray(value) && Number(start) < 0 ? value.length + Number(start) : Number(start); return Array.isArray(value) && index in value ? [{ path: child(path, index), value: value[index] }] : []; }); continue; }
        const end = token(integer), step = take(':') ? Number(token(integer) ?? 1) : 1;
        list.push((item) => {
          const all = Array.isArray(item.value) ? children(item) : [], size = all.length, result: Found[] = [];
          const place = (value: string | undefined, fallback: number) => { if (value === undefined) return fallback; const number = Number(value); return number < 0 ? size + number : number; };
          if (step > 0) for (let index = Math.max(0, place(start, 0)); index < Math.min(size, place(end, size)); index += step) result.push(all[index]);
          if (step < 0) for (let index = Math.min(size - 1, place(start, size - 1)); index > Math.max(-1, place(end, -1)); index += step) result.push(all[index]);
          return result;
        });
      }
    } while (take(','));
    need(']');
    return (item, top) => list.flatMap((select) => select(item, top));
  }
  function segments(): Selector[] {
    const list: Selector[] = [];
    for (;;) {
      const deep = query.startsWith('..', at);
      let select: Selector;
      if (deep || query[at] === '.') {
        at += deep ? 2 : 1;
        if (deep && query[at] === '[') { at++; select = bracket(); }
        else if (query[at] === '*') { at++; select = children; }
        else select = byName(token(name) ?? fail());
      } else if (query[at] === '[') { at++; select = bracket(); } else return list;
      list.push(deep ? (item, top) => tree(item).flatMap((found) => select(found, top)) : select);
    }
  }
  need('$');
  const steps = segments();
  space();
  if (at < query.length) fail();
  return steps.reduce<Found[]>((list, step) => list.flatMap((found) => step(found, root)), [{ path: '$', value: root }]);
}
