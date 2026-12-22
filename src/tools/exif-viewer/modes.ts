import type { FileMode } from '../../shared/file-tool/types.ts';
import { InputError, type L, type Row } from '../../shared/quick-tool/types.ts';
import { each, imageTypes, loadImage, stem } from '../../shared/image/files.ts';
import { gpsPosition, readMetadata, removeMetadata } from '../../shared/image/metadata.ts';

const labels: Record<string, L> = {
  Make: ['Camera brand', 'Hãng máy'], Model: ['Camera model', 'Dòng máy'], LensModel: ['Lens', 'Ống kính'], DateTimeOriginal: ['Taken', 'Thời điểm chụp'], DateTime: ['Changed', 'Thời điểm sửa'], ExposureTime: ['Shutter speed', 'Tốc độ màn trập'], FNumber: ['Aperture', 'Khẩu độ'], ISO: 'ISO', FocalLength: ['Focal length', 'Tiêu cự'], FocalLength35mm: ['Focal length (35 mm)', 'Tiêu cự (quy đổi 35 mm)'], ExposureBias: ['Exposure compensation', 'Bù trừ sáng'], Flash: ['Flash', 'Đèn flash'], Software: ['Software', 'Phần mềm'], Artist: ['Author', 'Tác giả'], Copyright: ['Copyright', 'Bản quyền'], ImageDescription: ['Description', 'Mô tả'], Orientation: ['Orientation', 'Hướng ảnh'], BodySerialNumber: ['Camera serial number', 'Số sê-ri máy'], CameraOwner: ['Camera owner', 'Chủ máy'],
};
const divisor = (a: number, b: number): number => b ? divisor(b, a % b) : a;
const hint: L = ['JPG, PNG or WebP. The picture never leaves your browser.', 'JPG, PNG hoặc WebP. Ảnh không rời khỏi trình duyệt.'];

export const modes: readonly FileMode[] = [
  { id: 'exif-viewer', accept: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp', hint, fields: [], async run([file], _, context) {
    const { kind, tags, other } = readMetadata(new Uint8Array(await file.arrayBuffer()));
    if (!kind) throw new InputError('Choose a JPG, PNG or WebP file.', 'Hãy chọn tệp JPG, PNG hoặc WebP.');
    const rows: Row[] = [], place = gpsPosition(tags);
    if (place) rows.push([['Location (latitude, longitude)', 'Vị trí (vĩ độ, kinh độ)'], `${place.latitude.toFixed(6)}, ${place.longitude.toFixed(6)}`]);
    for (const name of [...Object.keys(labels), ...[...tags.keys()].filter((key) => !(key in labels) && !key.startsWith('GPS'))]) {
      const value = tags.get(name);
      if (value === undefined) continue;
      const first = typeof value === 'string' ? NaN : value[0];
      rows.push([labels[name] ?? name, typeof value === 'string' ? value : name === 'ExposureTime' ? first < 1 && first > 0 ? `1/${Math.round(1 / first)} s` : context.num(first, 1) + ' s' : name === 'FNumber' ? 'f/' + context.num(first, 1) : name.startsWith('FocalLength') ? context.num(first, 1) + ' mm' : name === 'Flash' ? context.t(first & 1 ? ['Fired', 'Có'] : ['Did not fire', 'Không']) : value.map((item) => Number.isFinite(item) ? context.num(item, 3) : '?').slice(0, 8).join(', ')]);
    }
    if (other.length) rows.push([['Also stored', 'Dữ liệu khác'], other.join('; ')]);
    if (!rows.length) return { rows: [[['Metadata', 'Siêu dữ liệu'], context.t(['None found', 'Không có'])]] };
    return { rows, note: place ? ['This picture shows where it was taken. Use Remove EXIF Data before you share it.', 'Ảnh này cho biết nơi chụp. Hãy dùng Xóa dữ liệu EXIF trước khi chia sẻ.'] : undefined };
  } },
  { id: 'remove-exif-data', accept: '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp', max: 100, hint, fields: [], async run(files, _, context) {
    return { files: await each(files, context, async (file) => {
      const clean = removeMetadata(new Uint8Array(await file.arrayBuffer()));
      if (!clean) throw new InputError(`“${file.name}” is not a JPG, PNG or WebP file.`, `“${file.name}” không phải tệp JPG, PNG hoặc WebP.`);
      return { name: stem(file.name) + '-clean' + file.name.slice(stem(file.name).length), blob: new Blob([clean as BlobPart], { type: file.type }), before: file.size };
    }), note: ['Location, camera, dates and comments are gone. The picture is not compressed again, and its color profile and orientation are kept.', 'Đã xóa vị trí, máy ảnh, ngày giờ và ghi chú. Ảnh không bị nén lại; hồ sơ màu và hướng ảnh được giữ.'] };
  } },
  { id: 'image-dimensions-checker', accept: imageTypes, max: 100, fields: [], async run(files, _, context) {
    const sizes = await each(files, context, async (file) => { const image = await loadImage(file); return [image.naturalWidth, image.naturalHeight] as const; });
    return { table: { head: [['File', 'Tệp'], ['Width', 'Rộng'], ['Height', 'Cao'], ['Aspect ratio', 'Tỉ lệ'], ['Megapixels', 'Megapixel']], rows: sizes.map(([width, height], index) => { const part = divisor(width, height); return [files[index].name, width + ' px', height + ' px', width / part > 50 && height / part > 50 ? context.num(width / height, 2) + ':1' : `${width / part}:${height / part}`, context.num(width * height / 1e6, 2)]; }) } };
  } },
];
