import type { FileContext, FileMode, OutputFile } from '../../shared/file-tool/types.ts';
import { uniqueNames } from '../../shared/file-tool/names.ts';
import { InputError, type Values } from '../../shared/quick-tool/types.ts';
import { number, select, text } from '../../shared/image/fields.ts';

const limit = 1_000_000_000;
async function pack(files: readonly { name: string; blob: Blob }[], level: number, context: FileContext, zipName: string): Promise<OutputFile> {
  const size = files.reduce((sum, { blob }) => sum + blob.size, 0);
  if (size > limit) throw new InputError('Choose files up to 1 GB in total.', 'Chọn các tệp có tổng dung lượng tối đa 1 GB.');
  const { zip } = await import('fflate'), names = uniqueNames(files.map(({ name }) => name)), entries: Record<string, Uint8Array> = {};
  for (const [index, { blob }] of files.entries()) { entries[names[index]] = new Uint8Array(await blob.arrayBuffer()); context.check(); context.progress(index / files.length / 2); }
  const bytes = await new Promise<Uint8Array>((resolve, reject) => { zip(entries, { level: level as 6 }, (error, data) => { if (error) reject(error); else resolve(data); }); });
  return { name: zipName.trim().replace(/[\\/:*?"<>|]/g, '-').replace(/(\.zip)?$/i, '.zip'), blob: new Blob([bytes as BlobPart], { type: 'application/zip' }), detail: context.t([`${files.length} files`, `${files.length} tệp`]), before: size };
}
/** New names from the settings, in the order the files are listed. */
export function renamed(names: readonly string[], values: Values, dates: readonly number[] = []) {
  const step = Number(values.start) || 0, width = Math.max(1, Number(values.digits) || 1);
  return uniqueNames(names.map((name, index) => {
    const dot = name.lastIndexOf('.'), stem = dot > 0 ? name.slice(0, dot) : name, end = dot > 0 ? name.slice(dot) : '', date = new Date(dates[index] ?? 0), two = (value: number) => String(value).padStart(2, '0');
    let next = values.find ? stem.split(values.find).join(values.replace ?? '') : stem;
    next = (values.pattern || '{name}').replace(/\{(name|n|date)\}/g, (_, key) => key === 'name' ? next : key === 'n' ? String(step + index).padStart(width, '0') : `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`);
    if (values.letters === 'lower') next = next.toLowerCase();
    if (values.letters === 'upper') next = next.toUpperCase();
    if (values.letters === 'slug') next = next.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z\d]+/g, '-').replace(/^-|-$/g, '');
    return (next.replace(/[\\/:*?"<>|]/g, '-') || 'file') + (values.letters === 'as' ? end : end.toLowerCase());
  }));
}
export const modes: readonly FileMode[] = [
  { id: 'zip-files', max: 2000, action: ['Create ZIP', 'Tạo ZIP'], hint: ['Any files, up to 1 GB in total. They never leave your browser.', 'Tệp bất kỳ, tổng tối đa 1 GB. Tệp không rời khỏi trình duyệt.'], fields: [{ id: 'name', kind: 'text', label: ['File name', 'Tên tệp'], initial: 'archive.zip' }, select('level', ['Compression', 'Mức nén'], [['6', ['Normal', 'Bình thường']], ['9', ['Smallest', 'Nhỏ nhất']], ['0', ['None (fastest)', 'Không nén (nhanh nhất)']]])],
    run: async (files, values, context) => ({ files: [await pack(files.map((file) => ({ name: file.name, blob: file })), Number(values.level), context, values.name)] }) },
  { id: 'unzip-files', accept: '.zip,.jar,.apk,.docx,.xlsx,.pptx,.epub,application/zip', hint: ['A ZIP file, or one built on ZIP such as DOCX, XLSX or EPUB.', 'Tệp ZIP hoặc loại dựa trên ZIP như DOCX, XLSX, EPUB.'], fields: [{ ...text('filter', ['Only names that contain', 'Chỉ lấy tên có chứa'], '.jpg', true) }], async run([file], values, context) {
    const { unzip } = await import('fflate'), wanted = values.filter?.trim().toLowerCase() ?? '', list: { name: string; size: number; packed: number }[] = [];
    let total = 0, tooLarge = false;
    const data = new Uint8Array(await file.arrayBuffer());
    const entries = await new Promise<Record<string, Uint8Array>>((resolve, reject) => {
      unzip(data, { filter({ name, originalSize, size }) {
        if (name.endsWith('/') || !name.toLowerCase().includes(wanted)) return false;
        list.push({ name, size: originalSize, packed: size });
        total += originalSize;
        // A small ZIP can unpack to terabytes, so the promised size is checked first.
        if (total > limit) tooLarge = true;
        return !tooLarge;
      } }, (error, result) => { if (error) reject(error); else resolve(result); });
    }).catch((error: { code?: number }) => { throw error.code === 14 || error.code === 13 ? new InputError('This ZIP uses a password or a method that is not supported.', 'ZIP này có mật khẩu hoặc dùng cách nén chưa được hỗ trợ.') : new InputError('This is not a ZIP file, or it is damaged.', 'Đây không phải tệp ZIP hoặc tệp đã hỏng.'); });
    if (tooLarge) throw new InputError('The files inside are larger than 1 GB together. Filter by name to take a part.', 'Các tệp bên trong lớn hơn 1 GB. Hãy lọc theo tên để lấy từng phần.');
    if (!list.length) throw new InputError('No files match.', 'Không có tệp nào khớp.');
    const { detectType } = await import('../file-inspector/signatures.ts');
    return { files: Object.entries(entries).map(([name, bytes]) => ({ name: name.split('/').pop() || name, detail: name.includes('/') ? name.slice(0, name.lastIndexOf('/') + 1) : undefined, blob: new Blob([bytes as BlobPart], { type: detectType(bytes.subarray(0, 8192))?.[1] })})), rows: [[['Files', 'Số tệp'], context.num(list.length)]], table: { head: [['Path', 'Đường dẫn'], ['Size', 'Kích thước'], ['Packed', 'Sau nén']], rows: list.map(({ name, size, packed }) => [name, context.num(size), context.num(packed)]) } };
  } },
  { id: 'batch-rename-files', max: 1000, ordered: true, action: ['Rename and make ZIP', 'Đổi tên và tạo ZIP'], hint: ['Copies with new names are saved in a ZIP. Your own files do not change.', 'Bản sao mang tên mới được lưu trong ZIP. Tệp gốc không đổi.'], fields: [{ id: 'pattern', kind: 'text', label: ['New name', 'Tên mới'], initial: '{name}-{n}', hint: ['{name} old name, {n} number, {date} date changed', '{name} tên cũ, {n} số thứ tự, {date} ngày sửa'] }, text('find', ['Find in old name', 'Tìm trong tên cũ'], 'IMG_', true), { ...text('replace', ['Replace with', 'Thay bằng'], ['holiday-', 'du-lich-'], true) }, number('start', ['First number', 'Số bắt đầu'], '1', 0, 1_000_000, ''), number('digits', ['Digits', 'Số chữ số'], '3', 1, 8, ''), select('letters', ['Letters', 'Kiểu chữ'], [['as', ['Keep', 'Giữ nguyên']], ['lower', ['lower case', 'chữ thường']], ['upper', ['UPPER CASE', 'CHỮ HOA']], ['slug', ['web-friendly', 'khong-dau-cho-web']]])], async run(files, values, context) {
    const names = renamed(files.map(({ name }) => name), values, files.map(({ lastModified }) => lastModified));
    return { files: [await pack(files.map((file, index) => ({ name: names[index], blob: file })), 0, context, 'renamed.zip')], table: { head: [['Old name', 'Tên cũ'], ['New name', 'Tên mới']], rows: files.map(({ name }, index) => [name, names[index]]) } };
  } },
];
