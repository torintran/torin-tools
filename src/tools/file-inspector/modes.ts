import { sha256 } from '@noble/hashes/sha2.js';
import { formatBytes } from '../../app/history/format.ts';
import type { FileContext, FileMode } from '../../shared/file-tool/types.ts';
import { InputError, type L } from '../../shared/quick-tool/types.ts';
import { check, number, select } from '../../shared/image/fields.ts';
import { allFolders, buildTree, drawTree } from './folder.ts';
import { detectType } from './signatures.ts';

const chunk = 4 * 1024 * 1024, anyFile: L = ['Any file. It never leaves your browser.', 'Tệp bất kỳ. Tệp không rời khỏi trình duyệt.'];
const headOf = async (file: Blob) => new Uint8Array(await file.slice(0, 8192).arrayBuffer());
const endOf = (name: string) => /\.([^./\\]+)$/.exec(name)?.[1].toLowerCase() ?? '';
/** Reads a file piece by piece, so size does not matter. */
async function hash(file: File, context: FileContext, done = 0, total = file.size) {
  const state = sha256.create();
  for (let at = 0; at < file.size; at += chunk) { state.update(new Uint8Array(await file.slice(at, at + chunk).arrayBuffer())); context.check(); context.progress((done + at) / (total || 1)); }
  return Array.from(state.digest(), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
function groupBy<K>(files: readonly File[], key: (file: File) => K) {
  const groups = new Map<K, File[]>();
  for (const file of files) { const name = key(file), group = groups.get(name); if (group) group.push(file); else groups.set(name, [file]); }
  return groups;
}
const when = (time: number, locale: string) => new Date(time).toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-US', { dateStyle: 'medium', timeStyle: 'medium' });

export const modes: readonly FileMode[] = [
  { id: 'file-inspector', hint: anyFile, fields: [], async run([file], _, context) {
    const type = detectType(await headOf(file)), end = endOf(file.name), wrong = type && type[2] && end && !type[2].split(' ').includes(end);
    return { rows: [[['Real type', 'Loại thật'], type ? type[0] : context.t(['Unknown binary data', 'Dữ liệu nhị phân không rõ loại'])], ['MIME', type?.[1] ?? 'application/octet-stream'], [['Extension', 'Phần mở rộng'], end ? '.' + end : context.t(['None', 'Không có'])], [['Size', 'Kích thước'], `${formatBytes(file.size, context.locale)} (${context.num(file.size)} bytes)`], [['Last changed', 'Sửa lần cuối'], when(file.lastModified, context.locale)], ['SHA-256', await hash(file, context)]],
      note: wrong ? [`The extension .${end} does not match the content. This is usual for some formats, but be careful with files from strangers.`, `Phần mở rộng .${end} không khớp với nội dung. Một số định dạng vẫn như vậy, nhưng hãy cẩn thận với tệp từ người lạ.`] : undefined };
  } },
  { id: 'hex-viewer', hint: anyFile, fields: [number('start', ['Start at byte', 'Bắt đầu từ byte'], '0', 0, Number.MAX_SAFE_INTEGER, ''), select('length', ['Show', 'Hiển thị'], [['512', '512 bytes'], ['4096', '4 KB'], ['16384', '16 KB'], ['65536', '64 KB']]), select('width', ['Bytes per line', 'Số byte mỗi dòng'], [['16', '16'], ['8', '8'], ['32', '32']])], async run([file], values) {
    const start = Math.floor(Number(values.start)), width = Number(values.width), bytes = new Uint8Array(await file.slice(start, start + Number(values.length)).arrayBuffer());
    if (!bytes.length) throw new InputError('The file ends before this byte.', 'Tệp kết thúc trước byte này.');
    const lines = [];
    for (let at = 0; at < bytes.length; at += width) { const row = [...bytes.subarray(at, at + width)]; lines.push(`${(start + at).toString(16).padStart(8, '0')}  ${row.map((byte) => byte.toString(16).padStart(2, '0')).join(' ').padEnd(width * 3 - 1)}  ${row.map((byte) => byte > 31 && byte < 127 ? String.fromCharCode(byte) : '.').join('')}`); }
    return { text: lines.join('\n'), textFile: { name: file.name + '.hex.txt', type: 'text/plain' }, note: [`Bytes ${start}–${start + bytes.length - 1} of ${file.size}.`, `Byte ${start}–${start + bytes.length - 1} trên ${file.size}.`] };
  } },
  { id: 'duplicate-file-finder', hint: ['Choose many files. They are compared by content, not by name.', 'Chọn nhiều tệp. Công cụ so sánh nội dung, không so tên.'], min: 2, max: 2000, fields: [], async run(files, _, context) {
    const bySize = groupBy(files, ({ size }) => size), check = [...bySize.values()].filter((group) => group.length > 1).flat(), total = check.reduce((sum, { size }) => sum + size, 0), byHash = new Map<string, File[]>();
    let done = 0;
    for (const file of check) { const key = await hash(file, context, done, total); byHash.set(key, [...byHash.get(key) ?? [], file]); done += file.size; }
    const groups = [...byHash.values()].filter((group) => group.length > 1).sort((a, b) => b[0].size * (b.length - 1) - a[0].size * (a.length - 1)), waste = groups.reduce((sum, group) => sum + group[0].size * (group.length - 1), 0);
    return { rows: [[['Groups of duplicates', 'Số nhóm trùng'], context.num(groups.length)], [['Space you can free', 'Dung lượng có thể giải phóng'], formatBytes(waste, context.locale)]], ...(groups.length ? { table: { head: [['Group', 'Nhóm'], ['File', 'Tệp'], ['Size', 'Kích thước'], ['Last changed', 'Sửa lần cuối']], rows: groups.flatMap((group, index) => group.map((file) => [String(index + 1), file.name, formatBytes(file.size, context.locale), when(file.lastModified, context.locale)])) } } : {}), note: ['Nothing is deleted. A web page cannot remove files from your disk.', 'Công cụ không xóa gì cả. Trang web không thể xóa tệp trên máy bạn.'] };
  } },
  { id: 'compare-files', hint: ['Two files of any kind.', 'Hai tệp bất kỳ.'], min: 2, max: 2, fields: [], async run([a, b], _, context) {
    let first = -1, different = 0;
    const length = Math.min(a.size, b.size);
    for (let at = 0; at < length; at += chunk) {
      const [left, right] = await Promise.all([a, b].map(async (file) => new Uint8Array(await file.slice(at, Math.min(length, at + chunk)).arrayBuffer())));
      for (let index = 0; index < left.length; index++) if (left[index] !== right[index]) { if (first < 0) first = at + index; different++; }
      context.check(); context.progress(at / length);
    }
    const same = a.size === b.size && first < 0;
    return { rows: [[['Result', 'Kết quả'], context.t(same ? ['The files are identical', 'Hai tệp giống hệt nhau'] : ['The files are different', 'Hai tệp khác nhau'])], ...(same ? [] : [[['First different byte', 'Byte khác đầu tiên'], context.num(first < 0 ? length : first)] as const, [['Different bytes', 'Số byte khác nhau'], context.num(different + Math.abs(a.size - b.size))] as const]), [a.name, formatBytes(a.size, context.locale)], [b.name, formatBytes(b.size, context.locale)]] };
  } },
  { id: 'file-size-analyzer', hint: ['Choose many files to see which take the most space.', 'Chọn nhiều tệp để xem tệp nào chiếm nhiều chỗ nhất.'], max: 5000, fields: [select('by', ['Group by', 'Nhóm theo'], [['file', ['File', 'Tệp']], ['type', ['Extension', 'Phần mở rộng']]])], run(files, { by }, context) {
    const total = files.reduce((sum, { size }) => sum + size, 0), groups = by === 'type' ? [...groupBy(files, ({ name }) => '.' + endOf(name))].map(([name, list]) => [`${name} (${list.length})`, list.reduce((sum, { size }) => sum + size, 0)] as const) : files.map(({ name, size }) => [name, size] as const);
    return { rows: [[['Total', 'Tổng'], formatBytes(total, context.locale)], [['Files', 'Số tệp'], context.num(files.length)], [['Average', 'Trung bình'], formatBytes(Math.round(total / files.length), context.locale)]], table: { head: [by === 'type' ? ['Extension', 'Phần mở rộng'] : ['File', 'Tệp'], ['Size', 'Kích thước'], ['Share', 'Tỉ lệ']], rows: [...groups].sort((a, b) => b[1] - a[1]).map(([name, size]) => [name, formatBytes(size, context.locale), context.num(total ? size / total * 100 : 0, 1) + '%']) } };
  } },
  { id: 'folder-inspector', folder: true, max: 50_000, hint: ['Your browser may call this an upload. Nothing is sent: the page only reads names and sizes.', 'Trình duyệt có thể gọi đây là tải lên. Không có gì được gửi đi: trang chỉ đọc tên và dung lượng.'], fields: [number('depth', ['Levels in the tree', 'Số cấp trong cây'], '3', 1, 50, ''), check('sizes', ['Show sizes', 'Hiện dung lượng'], true), check('hidden', ['Skip hidden folders and node_modules', 'Bỏ qua thư mục ẩn và node_modules'], true)], run(files, values, context) {
    const entries = files.map((file) => ({ path: file.webkitRelativePath || file.name, size: file.size, time: file.lastModified })).filter(({ path }) => values.hidden !== '1' || !path.split('/').slice(1).some((step) => step === 'node_modules' || step.startsWith('.')));
    if (!entries.length) throw new InputError('There are no files to show. Turn off “Skip hidden folders and node_modules” to see them all.', 'Không có tệp nào để hiện. Tắt “Bỏ qua thư mục ẩn và node_modules” để xem tất cả.');
    const root = buildTree(entries), folders = allFolders(root), size = (bytes: number) => formatBytes(bytes, context.locale), largest = entries.reduce((a, b) => b.size > a.size ? b : a), newest = entries.reduce((a, b) => b.time > a.time ? b : a), blank = entries.filter((entry) => !entry.size).length;
    return { rows: [[['Total size', 'Tổng dung lượng'], size(root.size)], [['Files', 'Số tệp'], context.num(root.files)], [['Folders', 'Số thư mục'], context.num(folders.length)], [['Deepest level', 'Cấp sâu nhất'], context.num(Math.max(0, ...folders.map(({ depth }) => depth)))], [['Largest file', 'Tệp lớn nhất'], `${largest.path} (${size(largest.size)})`], [['Last changed', 'Sửa gần nhất'], `${newest.path} (${when(newest.time, context.locale)})`], [['Empty files', 'Tệp rỗng'], context.num(blank)]],
      text: drawTree(root, Number(values.depth) + 1, values.sizes === '1' ? size : undefined).map((line) => line.slice(4)).join('\n'), textFile: { name: 'folder-tree.txt', type: 'text/plain' },
      table: { head: [['Folder', 'Thư mục'], ['Size', 'Dung lượng'], ['Files', 'Số tệp'], ['Share', 'Tỉ lệ']], rows: folders.sort((a, b) => b.folder.size - a.folder.size).slice(0, 100).map(({ path, folder }) => [path, size(folder.size), context.num(folder.files), context.num(root.size ? folder.size / root.size * 100 : 0, 1) + '%']) },
      note: ['Browsers do not report empty folders. The table shows the 100 largest folders.', 'Trình duyệt không báo thư mục rỗng. Bảng hiện 100 thư mục lớn nhất.'] };
  } },
];
