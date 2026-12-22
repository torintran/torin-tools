import { randomInt } from '../../shared/secure-random.ts';
import type { Mode } from '../../shared/quick-tool/types.ts';

const opening = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.';
const vocabulary = ('lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi '
  + 'aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum').split(' ');

const word = () => vocabulary[randomInt(vocabulary.length)];
function sentence() {
  const list = Array.from({ length: 6 + randomInt(9) }, word);
  if (list.length > 9) list[3 + randomInt(4)] += ',';
  const joined = list.join(' ');
  return joined[0].toUpperCase() + joined.slice(1) + '.';
}
const paragraph = () => Array.from({ length: 4 + randomInt(4) }, sentence).join(' ');

export function lorem(unit: string, count: number, classic: boolean) {
  if (unit === 'words') {
    const start = classic ? opening.toLowerCase().replace(/[.,]/g, '').split(' ') : [];
    return Array.from({ length: count }, (_, index) => start[index] ?? word()).join(' ');
  }
  const items = Array.from({ length: count }, unit === 'sentences' ? sentence : paragraph);
  if (classic) items[0] = unit === 'sentences' ? opening : opening + ' ' + items[0];
  return items.join(unit === 'sentences' ? ' ' : '\n\n');
}

export const modes: readonly Mode[] = [{ id: 'lorem-ipsum-generator', generate: true, fields: [
  { id: 'unit', kind: 'select', label: ['Generate', 'Tạo'], options: [['paragraphs', ['Paragraphs', 'Đoạn']], ['sentences', ['Sentences', 'Câu']], ['words', ['Words', 'Từ']]] },
  { id: 'count', kind: 'number', label: ['How many', 'Số lượng'], initial: '3', min: 1, max: 500 },
  { id: 'classic', kind: 'check', label: ['Start with “Lorem ipsum dolor sit amet”', 'Bắt đầu bằng “Lorem ipsum dolor sit amet”'], initial: '1' },
], run: (values) => ({ text: lorem(values.unit, Math.floor(Number(values.count)), values.classic === '1') }) }];
