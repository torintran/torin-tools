import { InputError } from '../../shared/quick-tool/types.ts';

function gamma(x: number): number {
  if (Number.isInteger(x)) { if (x <= 0) return NaN; let product = 1; for (let value = 2; value < x; value++) { product *= value; if (product === Infinity) break; } return product; }
  if (x < .5) return Math.PI / (Math.sin(Math.PI * x) * gamma(1 - x));
  const [first, ...rest] = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  const y = x - 1, t = y + 7.5;
  return Math.sqrt(2 * Math.PI) * t ** (y + .5) * Math.exp(-t) * rest.reduce((sum, value, index) => sum + value / (y + index + 1), first);
}
/** Exact at multiples of 30° and 45°, where floating point would show 6e-17 instead of 0. */
const clean = (value: number) => Math.abs(value) < 1e-15 ? 0 : Math.abs(value - Math.round(value * 2) / 2) < 1e-15 ? Math.round(value * 2) / 2 : value;

/** Arithmetic parser: + − × ÷ mod ^ ! %, parentheses, implied multiplication and named functions. */
export function evaluate(source: string, degrees: boolean): number {
  const text = source.replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/π/g, 'pi').replace(/√/g, 'sqrt').replace(/\*\*/g, '^').toLowerCase();
  const turn = degrees ? Math.PI / 180 : 1;
  const functions: Record<string, (...values: number[]) => number> = {
    sin: (x) => clean(Math.sin(x * turn)), cos: (x) => clean(Math.cos(x * turn)), tan: (x) => clean(Math.cos(x * turn)) === 0 ? NaN : clean(Math.tan(x * turn)),
    asin: (x) => Math.asin(x) / turn, acos: (x) => Math.acos(x) / turn, atan: (x) => Math.atan(x) / turn, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
    sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, exp: Math.exp, ln: Math.log, log: (x, base = 10) => base === 10 ? Math.log10(x) : Math.log(x) / Math.log(base), log2: Math.log2,
    round: (x, digits = 0) => Math.round(x * 10 ** digits) / 10 ** digits, floor: Math.floor, ceil: Math.ceil, min: Math.min, max: Math.max,
  };
  const constants: Record<string, number> = { pi: Math.PI, e: Math.E, tau: 2 * Math.PI, phi: (1 + Math.sqrt(5)) / 2 };
  let at = 0, depth = 0;
  const fail = (): never => { throw new InputError(`Something is wrong at character ${at + 1}.`, `Có lỗi ở ký tự ${at + 1}.`); };
  const space = () => { while (/\s/.test(text[at] ?? '')) at++; };
  const take = (symbol: string) => { space(); if (!text.startsWith(symbol, at)) return false; at += symbol.length; return true; };
  function sum(): number {
    if (++depth > 200) fail();
    let value = product();
    for (;;) { if (take('+')) value += product(); else if (take('-')) value -= product(); else { depth--; return value; } }
  }
  function product(): number {
    let value = signed();
    for (;;) {
      if (take('*')) value *= signed(); else if (take('/')) value /= signed(); else if (take('mod')) { const by = signed(); value = ((value % by) + by) % by; }
      else { space(); if (/[(a-z\d.]/.test(text[at] ?? '')) value *= power(); else return value; }
    }
  }
  /** −2^2 is −4: the sign applies after the power. */
  function signed(): number { return take('-') ? -signed() : take('+') ? signed() : power(); }
  function power(): number { const base = postfix(); return take('^') ? base ** signed() : base; }
  function postfix(): number {
    let value = atom();
    for (;;) { if (take('!')) { if (value < 0 || !Number.isInteger(value)) throw new InputError('Factorial needs a whole number from 0 up.', 'Giai thừa cần số nguyên từ 0 trở lên.'); value = gamma(value + 1); } else if (take('%')) value /= 100; else return value; }
  }
  function atom(): number {
    if (take('(')) { const value = sum(); if (!take(')')) fail(); return value; }
    const digits = /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/.exec(text.slice(at))?.[0];
    if (digits) { at += digits.length; return Number(digits); }
    const word = /^[a-z][a-z\d]*/.exec(text.slice(at))?.[0] ?? fail();
    if (Object.hasOwn(constants, word)) { at += word.length; return constants[word]; }
    if (!Object.hasOwn(functions, word)) throw new InputError(`“${word}” is not a known function.`, `Không có hàm “${word}”.`);
    at += word.length;
    if (!take('(')) return functions[word](power());
    const values = [sum()];
    while (take(',')) values.push(sum());
    if (!take(')')) fail();
    return functions[word](...values);
  }
  const result = sum();
  if (at < text.length) fail();
  if (Number.isNaN(result)) throw new InputError('This has no real result.', 'Phép tính không có kết quả thực.');
  return result;
}
