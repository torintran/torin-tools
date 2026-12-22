import type { FileContext, FileMode } from '../../shared/file-tool/types.ts';
import { InputError, type Values } from '../../shared/quick-tool/types.ts';
import { color, number, output, outputFormat, paint, pictureHint, quality, range, select } from '../../shared/image/fields.ts';
import { each, encode, imageTypes, loadImage, saved, scaled } from '../../shared/image/files.ts';

type Size = readonly [id: string, name: string, width: number, height: number];
const instagram: readonly Size[] = [['ig-portrait', 'Instagram portrait', 1080, 1350], ['ig-tall', 'Instagram tall portrait', 1080, 1440], ['ig-square', 'Instagram square', 1080, 1080], ['ig-landscape', 'Instagram landscape', 1080, 566], ['ig-story', 'Instagram Story / Reel', 1080, 1920], ['ig-profile', 'Instagram profile', 320, 320]];
const youtube: readonly Size[] = [['yt-thumb', 'YouTube thumbnail', 1280, 720], ['yt-banner', 'YouTube banner', 2560, 1440], ['yt-profile', 'YouTube profile', 800, 800], ['yt-short', 'YouTube Shorts', 1080, 1920]];
const social: readonly Size[] = [['og', 'Open Graph / link preview', 1200, 630], ...instagram, ['fb-post', 'Facebook post', 1200, 630], ['fb-cover', 'Facebook cover (2×)', 1702, 630], ['x-post', 'X post', 1600, 900], ['x-header', 'X header', 1500, 500], ['x-profile', 'X profile', 400, 400], ['li-post', 'LinkedIn post', 1200, 627], ['li-banner', 'LinkedIn banner', 1584, 396], ['li-company', 'LinkedIn company banner', 1128, 191], ['li-profile', 'LinkedIn profile', 400, 400], ['tiktok', 'TikTok', 1080, 1920], ['pinterest', 'Pinterest pin', 1000, 1500], ...youtube];
const fit = select('fit', ['If the shape differs', 'Khi khác tỉ lệ'], [['cover', ['Fill and cut the edges', 'Phủ kín và cắt mép']], ['contain', ['Fit and add a background', 'Vừa khung và thêm nền']], ['fill', ['Stretch', 'Kéo giãn']]]), background = color('background', ['Background', 'Màu nền'], '#ffffff');
async function resize(files: readonly File[], values: Values, context: FileContext, sizeOf: (image: HTMLImageElement) => readonly [number, number], suffix = '') {
  return { files: await each(files, context, async (file) => {
    const image = await loadImage(file), [width, height] = sizeOf(image), format = outputFormat(values, file);
    const canvas = scaled(image, width, height, (values.fit ?? 'fill') as 'fill', values.fit === 'contain' ? paint(values.background) : undefined);
    return saved(file, `${suffix || '-' + canvas.width + 'x' + canvas.height}`, format, await encode(canvas, format, Number(values.quality)), canvas, true);
  }) };
}
const presets = (id: string, sizes: readonly Size[]): FileMode => ({ id, accept: imageTypes, max: 50, hint: pictureHint, fields: [select('size', ['Size', 'Kích thước'], sizes.map(([key, name, width, height]) => [key, `${name} (${width} × ${height})`])), fit, background, output, quality],
  run: (files, values, context) => { const [key, , width, height] = sizes.find(([key]) => key === values.size) ?? sizes[0]; return resize(files, values, context, () => [width, height], '-' + key); } });

export const modes: readonly FileMode[] = [
  { id: 'image-resizer', accept: imageTypes, max: 100, hint: pictureHint, fields: [{ ...number('width', ['Width', 'Chiều rộng'], '', 1, 16_384, 'px', true), example: '1200' }, { ...number('height', ['Height', 'Chiều cao'], '', 1, 16_384, 'px', true), example: ['Automatic', 'Tự động'] }, fit, background, output, quality], async run(files, values, context) {
    const width = Number(values.width), height = Number(values.height);
    if (!width && !height) return {};
    if ([width, height].some((side) => side && !Number.isInteger(side))) throw new InputError('Enter whole pixels.', 'Hãy nhập số pixel nguyên.');
    return resize(files, values, context, (image) => { const ratio = image.naturalWidth / image.naturalHeight; return [width || height * ratio, height || width / ratio]; });
  } },
  { id: 'resize-image-by-percentage', accept: imageTypes, max: 100, hint: pictureHint, fields: [range('percent', ['Size', 'Kích thước'], 50, 1, 400, '%'), output, quality], run: (files, values, context) => resize(files, values, context, (image) => [image.naturalWidth * Number(values.percent) / 100, image.naturalHeight * Number(values.percent) / 100]) },
  presets('social-media-image-resizer', social), presets('instagram-image-resizer', instagram), presets('youtube-thumbnail-resizer', youtube),
];
