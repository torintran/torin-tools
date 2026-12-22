import type { FileContext, FileMode, FileOutput } from '../../shared/file-tool/types.ts';
import type { Values } from '../../shared/quick-tool/types.ts';
import { InputError } from '../../shared/quick-tool/types.ts';
import { color, pictureHint, quality, range, select, paint } from '../../shared/image/fields.ts';
import { drawFile, each, encode, imageTypes, loadImage, saved, scaled, type Format } from '../../shared/image/files.ts';

const background = color('background', ['Color behind transparent parts', 'Màu nền thay phần trong suốt'], '#ffffff');
const scale = range('scale', ['Scale', 'Tỉ lệ'], 2, 1, 8, '×');
async function convert(files: readonly File[], values: Values, context: FileContext, format: Format): Promise<FileOutput> {
  return { files: await each(files, context, async (file) => {
    const canvas = values.scale ? await loadImage(file).then((image) => scaled(image, image.naturalWidth * Number(values.scale), image.naturalHeight * Number(values.scale))) : (await drawFile(file)).canvas;
    return saved(file, '', format, await encode(canvas, format, Number(values.quality || 100), paint(values.background ?? '#ffffff')), canvas, true);
  }) };
}
const pair = (id: string, accept: string, format: Format, extra: FileMode['fields'] = []): FileMode => ({
  id, accept, max: 100, hint: pictureHint,
  fields: [...extra, ...(format === 'jpeg' || format === 'webp' ? [quality] : []), ...(format === 'jpeg' && !accept.includes('bmp') ? [background] : [])],
  run: (files, values, context) => convert(files, values, context, format),
});

export const modes: readonly FileMode[] = [
  { id: 'image-converter', accept: imageTypes, max: 100, hint: pictureHint, fields: [select('to', ['Convert to', 'Chuyển sang'], [['png', 'PNG'], ['jpeg', 'JPG'], ['webp', 'WebP'], ['bmp', 'BMP'], ['ico', 'ICO']], 'jpeg'), quality, background], run: (files, values, context) => convert(files, values, context, values.to as Format) },
  pair('png-to-jpg', '.png,image/png', 'jpeg'), pair('jpg-to-png', '.jpg,.jpeg,image/jpeg', 'png'),
  pair('webp-to-png', '.webp,image/webp', 'png'), pair('webp-to-jpg', '.webp,image/webp', 'jpeg'),
  pair('png-to-webp', '.png,image/png', 'webp'), pair('jpg-to-webp', '.jpg,.jpeg,image/jpeg', 'webp'),
  pair('avif-to-jpg', '.avif,image/avif', 'jpeg'), pair('avif-to-png', '.avif,image/avif', 'png'),
  pair('bmp-to-png', '.bmp,image/bmp', 'png'), pair('bmp-to-jpg', '.bmp,image/bmp', 'jpeg'),
  pair('gif-to-png', '.gif,image/gif', 'png'), pair('gif-to-jpg', '.gif,image/gif', 'jpeg'),
  pair('svg-to-jpg', '.svg,image/svg+xml', 'jpeg', [scale]), pair('png-to-bmp', '.png,image/png', 'bmp'),
  { id: 'image-to-base64', accept: imageTypes, hint: pictureHint, fields: [select('as', ['Write as', 'Viết dạng'], [['uri', 'Data URI'], ['css', 'CSS background-image'], ['html', 'HTML <img>'], ['raw', ['Base64 only', 'Chỉ Base64']]])], async run([file], { as }) {
    if (file.size > 5_000_000) throw new InputError('Choose a picture up to 5 MB. Base64 makes it a third larger.', 'Chọn ảnh tối đa 5 MB. Base64 làm ảnh lớn thêm một phần ba.');
    await loadImage(file);
    const uri = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(reader.error); reader.readAsDataURL(file); });
    return { text: as === 'raw' ? uri.slice(uri.indexOf(',') + 1) : as === 'css' ? `background-image: url("${uri}");` : as === 'html' ? `<img src="${uri}" alt="">` : uri, textFile: { name: 'image-base64.txt', type: 'text/plain' } };
  } },
];
