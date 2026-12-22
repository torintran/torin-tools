import { formatBytes } from '../../app/history/format.ts';
import type { FileMode } from '../../shared/file-tool/types.ts';
import { wrapText } from '../../shared/quick-tool/svg-text.ts';
import { InputError, type L } from '../../shared/quick-tool/types.ts';
import { color, paint, range } from '../../shared/image/fields.ts';
import { readFont, scripts } from './font.ts';

const accept = '.ttf,.otf,.woff,.woff2,.ttc,font/*', hint: L = ['TTF, OTF, WOFF or WOFF2. The font never leaves your browser.', 'TTF, OTF, WOFF hoặc WOFF2. Phông chữ không rời khỏi trình duyệt.'];
const weights: Record<number, string> = { 100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black' };
const widths = ['', '50', '62.5', '75', '87.5', '100', '112.5', '125', '150', '200'];
/** Embedding permission, from the low bits of OS/2 fsType. */
const embedding = (type: number): L => type & 2 ? ['Not allowed', 'Không cho phép'] : type & 8 ? ['Allowed, also for editing', 'Cho phép, kể cả để chỉnh sửa'] : type & 4 ? ['For viewing and printing only', 'Chỉ để xem và in'] : ['Allowed, no limits set', 'Cho phép, không đặt giới hạn'];
const cssFormat: Record<string, string> = { ttf: 'truetype', otf: 'opentype', woff: 'woff', woff2: 'woff2', ttc: 'collection' };
const quote = (name: string) => `"${name.replace(/["\\\n]/g, '')}"`;

export const modes: readonly FileMode[] = [
  { id: 'font-inspector', accept, hint, fields: [], async run([file], _, context) {
    const font = await readFont(await file.arrayBuffer()), name = (...ids: number[]) => ids.map((id) => font.names.get(id)).find(Boolean), family = name(16, 1) ?? file.name.replace(/\.[^.]+$/, '');
    const wght = font.axes.find(({ tag }) => tag === 'wght'), end = /\.([^.]+)$/.exec(file.name)?.[1].toLowerCase() ?? '';
    const facts: (readonly [L, string | number | undefined])[] = [
      [['Family', 'Họ phông'], family], [['Style', 'Kiểu'], name(17, 2)], [['Format', 'Định dạng'], font.format + (font.fonts > 1 ? ` (${font.fonts})` : '')], [['Size', 'Dung lượng'], formatBytes(file.size, context.locale)],
      [['Weight', 'Độ đậm'], font.weight && [font.weight, weights[font.weight]].filter(Boolean).join(' · ')], [['Width', 'Độ rộng'], font.width && widths[font.width] && widths[font.width] + '%'], [['Italic', 'Nghiêng'], font.italic === undefined ? undefined : context.t(font.italic ? ['Yes', 'Có'] : ['No', 'Không'])],
      [['Variable axes', 'Trục biến đổi'], font.axes.map(({ tag, min, max }) => `${tag} ${context.num(min)}–${context.num(max)}`).join(', ')],
      [['Glyphs', 'Số hình chữ'], font.glyphs && context.num(font.glyphs)], [['Characters', 'Số ký tự'], context.num(font.characters.size)], [['Units per em', 'Đơn vị mỗi em'], font.unitsPerEm],
      [['Ascent and descent', 'Phần trên và dưới dòng'], font.ascent === undefined ? undefined : `${font.ascent} / ${font.descent}`], [['OpenType features', 'Tính năng OpenType'], font.features.join(', ')],
      [['Web embedding', 'Nhúng vào web'], font.embedding === undefined ? undefined : context.t(embedding(font.embedding))], [['Version', 'Phiên bản'], name(5)], [['PostScript name', 'Tên PostScript'], name(6)], [['Designer', 'Người thiết kế'], name(9)], [['Maker', 'Nhà phát hành'], name(8)],
      [['Copyright', 'Bản quyền'], name(0)], [['License', 'Giấy phép'], name(13)], [['License link', 'Liên kết giấy phép'], name(14)],
    ];
    const css = `@font-face {\n  font-family: ${quote(family)};\n  src: url("${encodeURI(file.name)}") format("${cssFormat[end] ?? 'truetype'}");\n  font-weight: ${wght ? `${wght.min} ${wght.max}` : font.weight ?? 400};\n  font-style: ${font.italic ? 'italic' : 'normal'};\n  font-display: swap;\n}`;
    return { rows: facts.flatMap(([label, value]) => value ? [[label, String(value)] as const] : []), text: css, table: { head: [['Language', 'Ngôn ngữ'], ['Letters it has', 'Chữ cái có sẵn'], ['Missing', 'Thiếu']], rows: scripts.map(([label, sample]) => {
      const missing = [...sample].filter((letter) => !font.characters.has(letter.codePointAt(0)!)), all = [...sample].length;
      return [context.t(label), context.num((all - missing.length) / all * 100, 0) + '%', missing.length === all ? '–' : missing.slice(0, 20).join(' ') + (missing.length > 20 ? ' …' : '')];
    }) }, note: ['The licence in the file is what its maker wrote. Check the seller’s terms before you use a font on a site.', 'Giấy phép trong tệp là do nhà phát hành ghi. Hãy xem điều khoản nơi bán trước khi dùng phông trên trang web.'] };
  } },
  { id: 'font-previewer', accept, hint, fields: [{ id: 'text', kind: 'area', label: ['Text', 'Chữ'], initial: 'The quick brown fox jumps over the lazy dog\nTiếng Việt có đủ dấu: ắ ề ộ ữ ỵ\n0123456789 !?&@#%' }, range('size', ['Text size', 'Cỡ chữ'], 48, 8, 200, 'px'), range('weight', ['Weight (variable fonts)', 'Độ đậm (phông biến đổi)'], 400, 100, 900, '', 50), color('ink', ['Text color', 'Màu chữ'], '#14242b'), color('back', ['Background', 'Nền'], '#ffffff')], async run([file], values, context) {
    const family = 'torin-preview-' + crypto.randomUUID(), face = new FontFace(family, await file.arrayBuffer(), { weight: '1 1000' });
    try { await face.load(); } catch { throw new InputError('The browser cannot open this font.', 'Trình duyệt không mở được phông chữ này.'); }
    context.check();
    document.fonts.add(face);
    try {
      const size = Number(values.size), font = `${values.weight} ${size}px "${family}"`, width = 1000, pad = 40, line = size * 1.4, lines = wrapText(values.text, width - pad * 2, font, size, 60);
      const canvas = document.createElement('canvas'), scale = 2;
      canvas.width = width * scale; canvas.height = Math.min(16000, Math.ceil(lines.length * line + pad * 2) * scale);
      const draw = canvas.getContext('2d')!;
      draw.scale(scale, scale); draw.fillStyle = paint(values.back); draw.fillRect(0, 0, width, canvas.height); draw.fillStyle = paint(values.ink); draw.font = font; draw.textBaseline = 'middle';
      lines.forEach((text, index) => draw.fillText(text, pad, pad + line * (index + .5)));
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
      if (!blob) throw new InputError('The picture is too large.', 'Ảnh quá lớn.');
      return { files: [{ name: file.name.replace(/\.[^.]+$/, '') + '-preview.png', blob, detail: `${canvas.width} × ${canvas.height}` }], note: ['Letters the font does not have are drawn in another font.', 'Chữ cái phông không có sẽ hiện bằng phông khác.'] };
    } finally { document.fonts.delete(face); }
  } },
];
