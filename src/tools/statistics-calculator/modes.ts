import { number } from '../../shared/quick-tool/fields.ts';
import { evaluate } from './expression.ts';
import { InputError, type Field, type Mode } from '../../shared/quick-tool/types.ts';

export function parseNumbers(value: string): number[] {
  return value.split(/[\s,;]+/).filter(Boolean).map((token) => {
    const result = Number(token);
    if (!Number.isFinite(result)) throw new InputError(`“${token.slice(0, 20)}” is not a number. Use a dot for decimals.`, `“${token.slice(0, 20)}” không phải số. Dùng dấu chấm cho số thập phân.`);
    return result;
  });
}
/** Linear interpolation between closest ranks: Excel PERCENTILE.INC, NumPy's default. */
export function percentile(sorted: readonly number[], p: number) {
  const at = (sorted.length - 1) * p, low = Math.floor(at);
  return sorted[low] + (sorted[Math.min(low + 1, sorted.length - 1)] - sorted[low]) * (at - low);
}
export function summarize(list: readonly number[]) {
  const sorted = [...list].sort((a, b) => a - b), sum = list.reduce((total, item) => total + item, 0), mean = sum / list.length;
  const squares = list.reduce((total, item) => total + (item - mean) ** 2, 0);
  const counts = new Map<number, number>();
  for (const item of list) counts.set(item, (counts.get(item) ?? 0) + 1);
  const most = [...counts.values()].reduce((a, b) => Math.max(a, b), 0);
  return { count: list.length, sum, mean, sorted, median: percentile(sorted, 0.5), modes: most > 1 ? [...counts].filter(([, count]) => count === most).map(([item]) => item).sort((a, b) => a - b) : [],
    variance: squares / list.length, sampleVariance: list.length > 1 ? squares / (list.length - 1) : undefined };
}

const integer = (value: string, name: string): bigint => {
  const text = value.trim();
  if (!/^-?\d{1,1000}$/.test(text)) throw new InputError(`${name}: enter a whole number.`, `${name}: hãy nhập số nguyên.`);
  return BigInt(text);
};
const abs = (value: bigint) => value < 0n ? -value : value;
export function gcd(a: bigint, b: bigint): bigint { a = abs(a); b = abs(b); while (b) [a, b] = [b, a % b]; return a; }

export type Fraction = { n: bigint; d: bigint };
export function reduce({ n, d }: Fraction): Fraction {
  if (d === 0n) throw new InputError('Division by zero.', 'Không chia được cho 0.');
  const divisor = gcd(n, d) * (d < 0n ? -1n : 1n);
  return divisor === 0n ? { n: 0n, d: 1n } : { n: n / divisor, d: d / divisor };
}
/** `3/4`, `1 1/2`, `-0.25` or `5`. */
export function parseFraction(value: string): Fraction {
  const text = value.trim();
  const mixed = /^(-?)(?:(\d{1,100})\s+)?(\d{1,100})\s*\/\s*(\d{1,100})$/.exec(text);
  if (mixed) { const [, sign, whole = '0', n, d] = mixed; return reduce({ n: (BigInt(whole) * BigInt(d) + BigInt(n)) * (sign ? -1n : 1n), d: BigInt(d) }); }
  const decimal = /^(-?)(\d{1,100})(?:\.(\d{1,100}))?$/.exec(text);
  if (!decimal) throw new InputError('Enter a fraction such as 3/4 or 1 1/2.', 'Hãy nhập phân số, ví dụ 3/4 hoặc 1 1/2.');
  const [, sign, whole, part = ''] = decimal;
  return reduce({ n: BigInt(whole + part) * (sign ? -1n : 1n), d: 10n ** BigInt(part.length) });
}

/** Prime factors by trial division; `limit` keeps the page responsive. */
export function factorize(value: number): number[] {
  const factors: number[] = [];
  let rest = value;
  for (let divisor = 2; divisor * divisor <= rest; divisor += divisor === 2 ? 1 : 2) while (rest % divisor === 0) { factors.push(divisor); rest /= divisor; }
  if (rest > 1) factors.push(rest);
  return factors;
}
const isPrime = (value: number) => value > 1 && factorize(value).length === 1;

const romanValues = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']] as const;
export function toRoman(value: number) { let rest = value, text = ''; for (const [amount, symbol] of romanValues) while (rest >= amount) { text += symbol; rest -= amount; } return text; }
export function fromRoman(value: string) {
  let rest = value.trim().toUpperCase(), total = 0;
  for (const [amount, symbol] of romanValues) while (rest.startsWith(symbol)) { total += amount; rest = rest.slice(symbol.length); }
  if (rest || toRoman(total) !== value.trim().toUpperCase()) throw new InputError('This is not a standard Roman numeral.', 'Không phải số La Mã đúng chuẩn.');
  return total;
}

const small = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const tens = '– – twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const scales = ['', ' thousand', ' million', ' billion', ' trillion', ' quadrillion', ' quintillion'];
const split = (digits: string) => digits.padStart(Math.ceil(digits.length / 3) * 3, '0').match(/.{3}/g)!.map(Number);
function englishGroup(value: number): string {
  if (value >= 100) return small[Math.floor(value / 100)] + ' hundred' + (value % 100 ? ' ' + englishGroup(value % 100) : '');
  return value < 20 ? small[value] : tens[Math.floor(value / 10)] + (value % 10 ? '-' + small[value % 10] : '');
}
const viDigits = 'không một hai ba bốn năm sáu bảy tám chín'.split(' ');
/** One group of three digits; `full` also reads leading zeros ("không trăm linh năm"). */
function vietnameseGroup(value: number, full: boolean): string {
  const [hundred, ten, unit] = [Math.floor(value / 100), Math.floor(value / 10) % 10, value % 10];
  const parts: string[] = [];
  if (hundred || full) parts.push(viDigits[hundred] + ' trăm');
  if (ten > 1) parts.push(viDigits[ten] + ' mươi'); else if (ten === 1) parts.push('mười'); else if (unit && parts.length) parts.push('linh');
  if (unit) parts.push(ten > 1 && unit === 1 ? 'mốt' : ten > 0 && unit === 5 ? 'lăm' : viDigits[unit]);
  return parts.join(' ');
}
export function numberToWords(value: string, language: 'en' | 'vi') {
  const match = /^(-?)0*(\d{1,21})(?:\.(\d{1,30}))?$/.exec(value.trim());
  if (!match) throw new InputError('Enter a number with up to 21 digits, such as 1234.56.', 'Hãy nhập số tối đa 21 chữ số, ví dụ 1234.56.');
  const [, sign, digits, decimals] = match, groups = split(digits);
  const zero = groups.every((group) => !group);
  let text: string;
  if (language === 'en') text = zero ? 'zero' : groups.map((group, index) => group ? englishGroup(group) + scales[groups.length - 1 - index] : '').filter(Boolean).join(' ');
  else {
    // Vietnamese repeats the scale every nine digits: nghìn, triệu, tỷ, nghìn tỷ, triệu tỷ, tỷ tỷ.
    const names = ['', ' nghìn', ' triệu', ' tỷ', ' nghìn tỷ', ' triệu tỷ', ' tỷ tỷ'];
    text = zero ? 'không' : groups.map((group, index) => group ? vietnameseGroup(group, groups.slice(0, index).some(Boolean)) + names[groups.length - 1 - index] : '').filter(Boolean).join(' ');
  }
  const digitNames = language === 'en' ? small : viDigits;
  return (sign && !(zero && !/[1-9]/.test(decimals ?? '')) ? language === 'en' ? 'minus ' : 'âm ' : '') + text + (decimals ? (language === 'en' ? ' point ' : ' phẩy ') + Array.from(decimals, (digit) => digitNames[Number(digit)]).join(' ') : '');
}

const list = (id: string, en: string, vi: string, example: string): Field => ({ id, kind: 'area', label: [en, vi], placeholder: ['Separated by spaces, commas or lines', 'Cách nhau bằng dấu cách, dấu phẩy hoặc xuống dòng'], example });
const text = (id: string, label: Field['label'], example: string): Field => ({ id, kind: 'text', label, example });

const currencies: Readonly<Record<string, { en: readonly [string, string, string?, string?]; vi: readonly [string, string?] }>> = {
  USD: { en: ['US dollar', 'US dollars', 'cent', 'cents'], vi: ['đô la Mỹ', 'xu'] }, EUR: { en: ['euro', 'euros', 'cent', 'cents'], vi: ['euro', 'xu'] },
  GBP: { en: ['pound', 'pounds', 'penny', 'pence'], vi: ['bảng Anh', 'xu'] }, VND: { en: ['Vietnamese dong', 'Vietnamese dong'], vi: ['đồng'] },
  JPY: { en: ['yen', 'yen'], vi: ['yên Nhật'] }, INR: { en: ['rupee', 'rupees', 'paisa', 'paise'], vi: ['rupee Ấn Độ', 'paisa'] },
  AUD: { en: ['Australian dollar', 'Australian dollars', 'cent', 'cents'], vi: ['đô la Úc', 'xu'] }, SGD: { en: ['Singapore dollar', 'Singapore dollars', 'cent', 'cents'], vi: ['đô la Singapore', 'xu'] },
};
export const modes: readonly Mode[] = [
  { id: 'statistics-calculator', textless: true, fields: [list('numbers', 'Numbers', 'Dãy số', '4 8 15 16 23 42 8')], run: (values, { num }) => {
    const data = summarize(parseNumbers(values.numbers)), [q1, q3] = [percentile(data.sorted, 0.25), percentile(data.sorted, 0.75)];
    const outliers = data.sorted.filter((item) => item < q1 - 1.5 * (q3 - q1) || item > q3 + 1.5 * (q3 - q1));
    return { rows: [[['Mean (average)', 'Trung bình'], num(data.mean)], [['Median', 'Trung vị'], num(data.median)], [['Mode', 'Yếu vị (mode)'], data.modes.slice(0, 20).map((item) => num(item)).join('; ') || '–'], [['Count', 'Số phần tử'], num(data.count)], [['Sum', 'Tổng'], num(data.sum)], [['Minimum', 'Nhỏ nhất'], num(data.sorted[0])], [['Maximum', 'Lớn nhất'], num(data.sorted.at(-1)!)],
      [['Standard deviation (sample)', 'Độ lệch chuẩn (mẫu)'], data.sampleVariance === undefined ? '–' : num(Math.sqrt(data.sampleVariance))], [['Standard deviation (population)', 'Độ lệch chuẩn (tổng thể)'], num(Math.sqrt(data.variance))], [['Variance (sample)', 'Phương sai (mẫu)'], data.sampleVariance === undefined ? '–' : num(data.sampleVariance)], [['Variance (population)', 'Phương sai (tổng thể)'], num(data.variance)],
      [['Lower quartile (Q1)', 'Tứ phân vị dưới (Q1)'], num(q1)], [['Upper quartile (Q3)', 'Tứ phân vị trên (Q3)'], num(q3)], [['Interquartile range', 'Khoảng tứ phân vị'], num(q3 - q1)], [['P10 / P90 / P99', 'P10 / P90 / P99'], [0.1, 0.9, 0.99].map((p) => num(percentile(data.sorted, p))).join(' / ')], [['Outliers (1.5 × IQR)', 'Giá trị ngoại lai (1,5 × IQR)'], outliers.slice(0, 20).map((item) => num(item)).join('; ') || '–']] };
  } },
  { id: 'weighted-average-calculator', textless: true, fields: [{ ...list('pairs', 'Value and weight, one pair per line', 'Giá trị và trọng số, mỗi dòng một cặp', '8.5 3\n7 2\n9.2 1'), placeholder: '8.5 3' }], run: (values, { num }) => {
    const pairs = values.pairs.split(/\r?\n/).filter((line) => line.trim()).map(parseNumbers);
    const bad = pairs.findIndex((pair) => pair.length !== 2 || pair[1] < 0);
    if (bad >= 0) throw new InputError(`Line ${bad + 1} needs one value and one weight of 0 or more.`, `Dòng ${bad + 1} cần một giá trị và một trọng số từ 0 trở lên.`);
    const weight = pairs.reduce((sum, [, item]) => sum + item, 0);
    if (!weight) throw new InputError('The weights add up to 0.', 'Tổng trọng số bằng 0.');
    return { rows: [[['Weighted average', 'Trung bình có trọng số'], num(pairs.reduce((sum, [value, item]) => sum + value * item, 0) / weight)], [['Total weight', 'Tổng trọng số'], num(weight)], [['Plain average', 'Trung bình thường'], num(pairs.reduce((sum, [value]) => sum + value, 0) / pairs.length)]] };
  } },
  { id: 'fraction-calculator', fields: [text('first', ['First fraction', 'Phân số thứ nhất'], '3/4'), { id: 'operation', kind: 'select', label: ['Operation', 'Phép tính'], options: [['+', ['Add (+)', 'Cộng (+)']], ['-', ['Subtract (−)', 'Trừ (−)']], ['*', ['Multiply (×)', 'Nhân (×)']], ['/', ['Divide (÷)', 'Chia (÷)']]] }, text('second', ['Second fraction', 'Phân số thứ hai'], '1 1/2')], run: (values, { num }) => {
    const a = parseFraction(values.first), b = parseFraction(values.second);
    const { n, d } = reduce(values.operation === '*' ? { n: a.n * b.n, d: a.d * b.d } : values.operation === '/' ? { n: a.n * b.d, d: a.d * b.n } : { n: a.n * b.d + (values.operation === '-' ? -1n : 1n) * b.n * a.d, d: a.d * b.d });
    const whole = abs(n) / d, rest = abs(n) % d;
    return { rows: [[['Result', 'Kết quả'], d === 1n ? String(n) : n + '/' + d], ...(whole && rest ? [[['Mixed number', 'Hỗn số'], `${n < 0n ? '-' : ''}${whole} ${rest}/${d}`] as const] : []), [['Decimal', 'Thập phân'], num(Number(n) / Number(d), 10)]] };
  } },
  { id: 'ratio-calculator', fields: [number('a', 'A', '4'), number('b', 'B', '3'), number('c', 'C', '1200')], run: (values, { num }) => {
    const [a, b, c] = [values.a, values.b, values.c].map(Number);
    if (!a || !b) throw new InputError('A and B cannot be 0.', 'A và B không được bằng 0.');
    const scale = 10 ** Math.min(12, Math.max(...[values.a, values.b].map((item) => (item.split('.')[1] ?? '').length)));
    const [x, y] = [BigInt(Math.round(a * scale)), BigInt(Math.round(b * scale))], divisor = gcd(x, y);
    return { rows: [[['D, so that A : B = C : D', 'D, để A : B = C : D'], num(b * c / a)], [['A : B simplified', 'A : B rút gọn'], `${x / divisor} : ${y / divisor}`], ['A ÷ B', num(a / b)]] };
  } },
  { id: 'gcd-lcm-calculator', textless: true, fields: [list('integers', 'Whole numbers', 'Các số nguyên', '12 18 30')], run: (values) => {
    const items = values.integers.split(/[\s,;]+/).filter(Boolean).map((item) => integer(item, item.slice(0, 20)));
    if (items.length > 1000) throw new InputError('Enter up to 1,000 numbers.', 'Nhập tối đa 1.000 số.');
    return { rows: [[['Greatest common divisor (GCD)', 'Ước chung lớn nhất (ƯCLN)'], String(items.reduce(gcd, 0n))], [['Least common multiple (LCM)', 'Bội chung nhỏ nhất (BCNN)'], String(items.reduce((a, b) => a && b ? abs(a * b) / gcd(a, b) : 0n, 1n))]] };
  } },
  { id: 'prime-number-checker', fields: [number('n', ['Whole number', 'Số nguyên'], '97', { min: 0, max: 1e12 })], run: (values, { t }) => {
    const n = Number(values.n);
    if (!Number.isInteger(n)) throw new InputError('Enter a whole number.', 'Hãy nhập số nguyên.');
    const powers = new Map<number, number>();
    for (const factor of n > 1 ? factorize(n) : []) powers.set(factor, (powers.get(factor) ?? 0) + 1);
    let next = n + 1;
    while (!isPrime(next)) next++;
    return { rows: [[['Prime?', 'Là số nguyên tố?'], t(isPrime(n) ? ['Yes', 'Có'] : ['No', 'Không'])], [['Prime factors', 'Thừa số nguyên tố'], [...powers].map(([factor, power]) => power > 1 ? `${factor}^${power}` : factor).join(' × ') || '–'], [['Next prime', 'Số nguyên tố kế tiếp'], String(next)]] };
  } },
  { id: 'factorial-calculator', wide: true, fields: [number('n', 'n', '20', { min: 0, max: 2000 })], run: (values) => {
    const n = Number(values.n);
    if (!Number.isInteger(n)) throw new InputError('Enter a whole number.', 'Hãy nhập số nguyên.');
    let result = 1n;
    for (let factor = 2n; factor <= BigInt(n); factor++) result *= factor;
    return { rows: [[`${n}!`, String(result)], [['Digits', 'Số chữ số'], String(String(result).length)]] };
  } },
  { id: 'exponent-calculator', fields: [number('base', ['Base', 'Cơ số'], '2'), number('exponent', ['Exponent', 'Số mũ'], '10')], run: (values, { num }) => {
    const base = Number(values.base), exponent = Number(values.exponent), power = base ** exponent;
    if (Number.isNaN(power)) throw new InputError('A negative base with this exponent has no real result.', 'Cơ số âm với số mũ này không có kết quả thực.');
    const root = exponent === 0 ? NaN : base < 0 && Math.abs(exponent % 2) === 1 ? -(Math.abs(base) ** (1 / exponent)) : base ** (1 / exponent);
    return { rows: [[['Base ^ exponent', 'Cơ số ^ số mũ'], num(power, 10)], [['Exponent-th root of base', 'Căn bậc (số mũ) của cơ số'], Number.isFinite(root) ? num(Number(root.toPrecision(14)), 10) : '–']] };
  } },
  { id: 'logarithm-calculator', fields: [number('x', 'x', '1000'), number('base', ['Base', 'Cơ số'], '10')], run: (values, { num }) => {
    const x = Number(values.x), base = Number(values.base);
    if (x <= 0) throw new InputError('x must be more than 0.', 'x phải lớn hơn 0.');
    if (base <= 0 || base === 1) throw new InputError('The base must be more than 0 and not 1.', 'Cơ số phải lớn hơn 0 và khác 1.');
    const result = base === 10 ? Math.log10(x) : base === 2 ? Math.log2(x) : Number((Math.log(x) / Math.log(base)).toPrecision(14));
    return { rows: [[['Logarithm', 'Logarit'], num(result, 10)], ['ln(x)', num(Math.log(x), 10)], ['log₁₀(x)', num(Math.log10(x), 10)], ['log₂(x)', num(Math.log2(x), 10)]] };
  } },
  { id: 'modulo-calculator', fields: [text('dividend', ['Dividend (a)', 'Số bị chia (a)'], '-17'), text('divisor', ['Divisor (n)', 'Số chia (n)'], '5')], run: (values) => {
    const a = integer(values.dividend, 'a'), n = integer(values.divisor, 'n');
    if (!n) throw new InputError('Division by zero.', 'Không chia được cho 0.');
    const remainder = a % n, modulo = remainder && (remainder < 0n) !== (n < 0n) ? remainder + n : remainder;
    return { rows: [[['Modulo (sign of n, as in Python)', 'Modulo (theo dấu của n, như Python)'], String(modulo)], [['Remainder (sign of a, as in C and JavaScript)', 'Số dư (theo dấu của a, như C và JavaScript)'], String(remainder)], [['Quotient, rounded down', 'Thương, làm tròn xuống'], String((a - modulo) / n)], [['Quotient, towards zero', 'Thương, làm tròn về 0'], String(a / n)]] };
  } },
  { id: 'quadratic-equation-solver', fields: [number('qa', 'a', '1'), number('qb', 'b', '-3'), number('qc', 'c', '2')], run: (values, { num, t }) => {
    const [a, b, c] = [values.qa, values.qb, values.qc].map(Number);
    if (!a) throw new InputError('a cannot be 0, or the equation is not quadratic.', 'a phải khác 0, nếu không đây không phải phương trình bậc hai.');
    const discriminant = b * b - 4 * a * c;
    let roots: string;
    if (discriminant < 0) { const [real, imaginary] = [num(-b / (2 * a), 8), num(Math.sqrt(-discriminant) / Math.abs(2 * a), 8)]; roots = `${real} ± ${imaginary}i`; } else {
      // Avoids subtracting nearly equal numbers when b² ≫ 4ac.
      const q = -(b + (b < 0 ? -1 : 1) * Math.sqrt(discriminant)) / 2;
      const found = [...new Set(q ? [q / a, c / q] : [0])].sort((x, y) => x - y);
      roots = found.map((root) => num(root, 8)).join('; ');
    }
    return { rows: [['x', roots], [['Discriminant', 'Biệt thức'], num(discriminant)], [['Roots', 'Nghiệm'], t(discriminant > 0 ? ['Two real roots', 'Hai nghiệm thực'] : discriminant ? ['Two complex roots', 'Hai nghiệm phức'] : ['One double root', 'Nghiệm kép'])], [['Vertex', 'Đỉnh'], `(${num(-b / (2 * a))}; ${num(c - b * b / (4 * a))})`]] };
  } },
  { id: 'roman-numeral-converter', fields: [text('roman', ['Number or Roman numeral', 'Số thường hoặc số La Mã'], '2026')], run: (values) => {
    const input = values.roman.trim();
    if (!/^\d+$/.test(input)) return { rows: [[['Number', 'Số thường'], String(fromRoman(input))]] };
    const value = Number(input);
    if (value < 1 || value > 3999) throw new InputError('Roman numerals cover 1 to 3999.', 'Số La Mã biểu diễn từ 1 đến 3999.');
    return { rows: [[['Roman numeral', 'Số La Mã'], toRoman(value)]] };
  } },
  { id: 'number-to-words', wide: true, fields: [text('amount', ['Number', 'Số'], '1234567.89')], run: (values) => ({ rows: [[['English', 'Tiếng Anh'], numberToWords(values.amount, 'en')], [['Vietnamese', 'Tiếng Việt'], numberToWords(values.amount, 'vi')]] }) },
  { id: 'amount-in-words', wide: true, fields: [text('amount', ['Amount', 'Số tiền'], '1250.50'), { id: 'currency', kind: 'select', label: ['Currency', 'Tiền tệ'], options: Object.keys(currencies).map((code) => [code, code]) }], run: (values) => {
    const { en: [one, many, cent, cents], vi: [unit, part] } = currencies[values.currency], match = /^0*(\d{1,18})(?:\.(\d{1,2}))?$/.exec(values.amount.trim().replace(/,(?=\d{3})/g, ''));
    if (!match) throw new InputError('Enter an amount with up to 2 decimals, such as 1250.50.', 'Hãy nhập số tiền tối đa 2 số lẻ, ví dụ 1250.50.');
    const whole = match[1], minor = String(Number((match[2] ?? '').padEnd(2, '0')));
    if (minor !== '0' && !part) throw new InputError(`${values.currency} has no smaller unit.`, `${values.currency} không có đơn vị nhỏ hơn.`);
    const capital = (value: string) => value[0].toUpperCase() + value.slice(1);
    return { rows: [[['English', 'Tiếng Anh'], capital(numberToWords(whole, 'en') + ' ' + (whole === '1' ? one : many) + (minor === '0' ? ' only' : ' and ' + numberToWords(minor, 'en') + ' ' + (minor === '1' ? cent : cents)))], [['Vietnamese', 'Tiếng Việt'], capital(numberToWords(whole, 'vi') + ' ' + unit + (minor === '0' ? ' chẵn' : ' và ' + numberToWords(minor, 'vi') + ' ' + part))]] };
  } },
  { id: 'percentile-calculator', textless: true, fields: [list('numbers', 'Numbers', 'Dãy số', '4 8 15 16 23 42 8'), { id: 'percent', kind: 'number', label: ['Percentile', 'Phân vị'], initial: '90', min: 0, max: 100, unit: '%' }, { id: 'value', kind: 'number', optional: true, label: ['Rank of this value (optional)', 'Hạng của giá trị (tùy chọn)'] }], run: (values, { num }) => {
    const sorted = parseNumbers(values.numbers).sort((a, b) => a - b), value = Number(values.value), below = sorted.filter((item) => item < value).length, equal = sorted.filter((item) => item === value).length;
    return { rows: [[[`Percentile ${values.percent}`, `Phân vị ${values.percent}`], num(percentile(sorted, Number(values.percent) / 100))], ...[25, 50, 75, 95, 99].map((p) => [`P${p}`, num(percentile(sorted, p / 100))] as const), ...(values.value?.trim() ? [[[`Percentile rank of ${values.value}`, `Hạng phân vị của ${values.value}`], num((below + equal / 2) / sorted.length * 100, 2) + '%'] as const] : [])], note: ['Interpolates between values, like PERCENTILE.INC in spreadsheets.', 'Nội suy giữa các giá trị, giống PERCENTILE.INC trong bảng tính.'] };
  } },
  { id: 'scientific-calculator', fields: [text('expression', ['Expression', 'Biểu thức'], '2 * sin(30) + sqrt(16)^2'), { id: 'angle', kind: 'select', label: ['Angles in', 'Góc tính bằng'], options: [['deg', ['Degrees', 'Độ']], ['rad', ['Radians', 'Radian']]] }], run: (values, { num }) => {
    const value = evaluate(values.expression, values.angle === 'deg');
    return { rows: [[['Result', 'Kết quả'], num(value, 12)], [['Full precision', 'Đủ chữ số'], String(value)], [['Scientific', 'Dạng khoa học'], value.toExponential(8).replace(/\.?0+e/, 'e')]], note: ['Functions: sin cos tan asin acos atan sqrt cbrt ln log log2 exp abs round floor ceil min max. Also ^ ! % mod, pi and e.', 'Hàm: sin cos tan asin acos atan sqrt cbrt ln log log2 exp abs round floor ceil min max. Có cả ^ ! % mod, pi và e.'] };
  } },
];
