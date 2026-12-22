import { InputError, type Field, type Mode } from '../../shared/quick-tool/types.ts';

/** `755`, `4755`, `rwxr-xr-x` or `-rwsr-xr-x` → permission bits. */
export function parseMode(value: string): number {
  const text = value.trim();
  if (/^0?[0-7]{3,4}$/.test(text) && text.length <= 5) return parseInt(text, 8);
  const symbols = /^[-dlbcps]?([r-][w-][xsS-])([r-][w-][xsS-])([r-][w-][xtT-])$/.exec(text);
  if (!symbols) throw new InputError('Enter permissions such as 755 or rwxr-xr-x.', 'Hãy nhập quyền, ví dụ 755 hoặc rwxr-xr-x.');
  let bits = 0;
  symbols.slice(1).forEach((part, index) => {
    const shift = 6 - index * 3;
    if (part[0] === 'r') bits |= 4 << shift;
    if (part[1] === 'w') bits |= 2 << shift;
    if (/[xst]/.test(part[2])) bits |= 1 << shift;
    if (/[sStT]/.test(part[2])) bits |= 0o4000 >> index;
  });
  return bits;
}

export function symbolic(bits: number) {
  return [6, 3, 0].map((shift, index) => {
    const part = bits >> shift, special = bits & (0o4000 >> index), letter = index === 2 ? 't' : 's';
    return (part & 4 ? 'r' : '-') + (part & 2 ? 'w' : '-') + (special ? part & 1 ? letter : letter.toUpperCase() : part & 1 ? 'x' : '-');
  }).join('');
}
export const octal = (bits: number) => bits.toString(8).padStart(3, '0');

const field: Field = { id: 'mode', kind: 'text', label: ['Permissions', 'Quyền'], example: '755', hint: ['Octal (755) or symbolic (rwxr-xr-x)', 'Dạng số (755) hoặc ký hiệu (rwxr-xr-x)'] };

export const modes: readonly Mode[] = [{ id: 'chmod-calculator', wide: true, fields: [field], run: (values, { t }) => {
  const bits = parseMode(values.mode);
  const describe = (shift: number) => ([[4, ['read', 'đọc']], [2, ['write', 'ghi']], [1, ['execute', 'chạy']]] as const).filter(([bit]) => (bits >> shift) & bit).map(([, name]) => t(name)).join(', ') || t(['none', 'không có']);
  const special = ([[0o4000, 'setuid'], [0o2000, 'setgid'], [0o1000, 'sticky']] as const).filter(([bit]) => bits & bit).map(([, name]) => name).join(', ');
  return { rows: [[['Octal', 'Dạng số'], octal(bits)], [['Symbolic', 'Ký hiệu'], symbolic(bits)], [['Command', 'Lệnh'], `chmod ${octal(bits)} file`], [['Owner', 'Chủ sở hữu'], describe(6)], [['Group', 'Nhóm'], describe(3)], [['Others', 'Người khác'], describe(0)],
    ...(special ? [[['Special bits', 'Bit đặc biệt'], special] as const] : []), [['umask for new folders', 'umask cho thư mục mới'], octal(0o777 & ~bits)]] };
} }];
