import type { Field, Mode } from '../../shared/quick-tool/types.ts';

const luhn = (digits: string) => [...digits].reverse().reduce((sum, digit, index) => { const value = Number(digit) * (index % 2 ? 2 : 1); return sum + (value > 9 ? value - 9 : value); }, 0) % 10 === 0;
type Rule = { id: string; tag: string; pattern: RegExp; accept?: (match: string) => boolean };
/** In order: longer, more specific values first, so a card number is not read as a phone number. */
const rules: readonly Rule[] = [
  { id: 'secret', tag: 'SECRET', pattern: /\beyJ[\w-]+\.[\w-]+\.[\w-]*|\b(?:sk|pk|rk|ghp|gho|github_pat|glpat|xox[abps]|AKIA|AIza)[-_\w]{12,}|(?<=\b(?:password|passwd|pwd|secret|token|api[_-]?key|mật khẩu)["']?\s*[:=]\s*["']?)[^\s"',;]{4,}/giu },
  { id: 'email', tag: 'EMAIL', pattern: /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.\p{L}{2,}/gu },
  { id: 'card', tag: 'CARD', pattern: /\b\d(?:[ -]?\d){12,18}\b/g, accept: (match) => luhn(match.replace(/\D/g, '')) },
  { id: 'ip', tag: 'IP', pattern: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b|\b(?:[\da-f]{1,4}:){7}[\da-f]{1,4}\b|\b(?:[\da-f]{1,4}:){1,6}:(?:[\da-f]{1,4}(?::[\da-f]{1,4})*)?/gi },
  { id: 'link', tag: 'URL', pattern: /\bhttps?:\/\/[^\s<>"']+/gi },
  { id: 'phone', tag: 'PHONE', pattern: /(?<![\w.])(?:\+\d{1,3}[ .-]?)?(?:\(\d{1,4}\)[ .-]?)?\d{2,4}(?:[ .-]?\d{2,4}){2,4}(?![\w])/g, accept: (match) => { const size = match.replace(/\D/g, '').length; return size >= 9 && size <= 15 && !/^\d{4}-\d{2}-\d{2}/.test(match); } },
];
const labels: Record<string, readonly [string, string]> = { secret: ['Passwords and API keys', 'Mật khẩu và API key'], email: ['Emails', 'Email'], card: ['Card numbers', 'Số thẻ'], ip: ['IP addresses', 'Địa chỉ IP'], link: ['Links', 'Liên kết'], phone: ['Phone numbers', 'Số điện thoại'] };
const example = 'Ana Tran (ana.tran@example.com, +1 555 010 9999) logged in from 203.0.113.7.\nCard 4242 4242 4242 4242, password: tea-and-milk';
export const modes: readonly Mode[] = [{ id: 'text-redactor', fields: [
  { id: 'text', kind: 'area', label: ['Input', 'Đầu vào'], placeholder: ['Paste text…', 'Dán văn bản…'], example }, { id: 'style', kind: 'select', label: ['Replace with', 'Thay bằng'], options: [['tag', '[EMAIL]'], ['number', '[EMAIL-1]'], ['block', '█████']] },
  { id: 'also', kind: 'text', optional: true, label: ['Also hide these words', 'Che thêm các từ'], hint: ['Separated by commas', 'Cách nhau bằng dấu phẩy'], example: 'Ana Tran' },
  ...rules.map(({ id }): Field => ({ id, kind: 'check', label: labels[id], initial: id === 'link' ? '0' : '1' }))],
run: (values, { num }) => {
  let total = 0, text = values.text;
  const seen = new Map<string, number>(), counters = new Map<string, number>();
  const mask = (match: string, tag: string) => {
    total++;
    if (values.style === 'block') return '█'.repeat(5);
    if (values.style === 'tag') return `[${tag}]`;
    // The same value keeps the same number, so the text still makes sense.
    const key = tag + match.toLowerCase();
    if (!seen.has(key)) { counters.set(tag, (counters.get(tag) ?? 0) + 1); seen.set(key, counters.get(tag)!); }
    return `[${tag}-${seen.get(key)}]`;
  };
  for (const word of (values.also ?? '').split(',').map((item) => item.trim()).filter(Boolean)) text = text.replace(new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu'), (match) => mask(match, 'NAME'));
  for (const { id, tag, pattern, accept } of rules) if (values[id] === '1') text = text.replace(pattern, (match) => !accept || accept(match) ? mask(match, tag) : match);
  return { text, note: [`${num(total)} items hidden. Read the result before you share it: names and unusual formats are not found automatically.`, `Đã che ${num(total)} mục. Hãy đọc lại trước khi chia sẻ: tên riêng và định dạng lạ không tự tìm được.`] };
} }];
