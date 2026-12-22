import { wordlist } from '@scure/bip39/wordlists/english.js';
import { randomInt } from '../../shared/secure-random.ts';
import type { Mode } from '../../shared/quick-tool/types.ts';

/** 2,048 common English words (the BIP-39 list, MIT licence): 11 bits of randomness each. */
export const modes: readonly Mode[] = [{ id: 'passphrase-generator', generate: true, fields: [
  { id: 'words', kind: 'number', label: ['Words', 'Số từ'], initial: '6', min: 3, max: 24 }, { id: 'separator', kind: 'select', label: ['Between words', 'Giữa các từ'], options: [['-', '-'], [' ', ['Space', 'Dấu cách']], ['.', '.'], ['_', '_']] }, { id: 'count', kind: 'number', label: ['How many', 'Số lượng'], initial: '3', min: 1, max: 100 },
  { id: 'capital', kind: 'check', label: ['Capitalize words', 'Viết hoa chữ đầu'] }, { id: 'digit', kind: 'check', label: ['Add a number', 'Thêm một chữ số'] }],
run: (values, { num }) => {
  const words = Math.floor(Number(values.words)), bits = words * 11 + (values.digit === '1' ? Math.log2(10 * words) : 0);
  const make = () => {
    const list = Array.from({ length: words }, () => { const word = wordlist[randomInt(wordlist.length)]; return values.capital === '1' ? word[0].toUpperCase() + word.slice(1) : word; });
    if (values.digit === '1') list[randomInt(words)] += randomInt(10);
    return list.join(values.separator);
  };
  return { text: Array.from({ length: Math.floor(Number(values.count)) }, make).join('\n'), note: [`About ${num(bits, 0)} bits of randomness. Use 6 words or more for important accounts. This is not a crypto wallet phrase.`, `Khoảng ${num(bits, 0)} bit ngẫu nhiên. Dùng từ 6 từ cho tài khoản quan trọng. Đây không phải cụm từ khôi phục ví tiền mã hóa.`] };
} }];
