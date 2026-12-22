import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { inflateSync } from 'node:zlib';
import { uniqueNames } from '../src/shared/file-tool/names.ts';
import { encodeBmp, encodeIco } from '../src/shared/image/files.ts';
import { blur, contentBox, keyFromEdges, keyOut, mainColors, type Pixels } from '../src/shared/image/filters.ts';
import { gpsPosition, readMetadata, removeMetadata } from '../src/shared/image/metadata.ts';
import { applySteps, operations } from '../src/shared/image/operations.ts';
import { crc32, encodePalettePng } from '../src/shared/image/png.ts';
import { decryptBytes, encryptBytes } from '../src/tools/encrypt-text/modes.ts';
import { unwrapFile, wrapFile } from '../src/tools/encrypt-file/modes.ts';
import { allFolders, buildTree, drawTree } from '../src/tools/file-inspector/folder.ts';
import { detectType } from '../src/tools/file-inspector/signatures.ts';
import { readFont } from '../src/tools/font-inspector/font.ts';
import { wrapText } from '../src/shared/quick-tool/svg-text.ts';
import { overlap } from '../src/tools/merge-images/modes.ts';
import { renamed } from '../src/tools/zip-files/modes.ts';

const picture = (width: number, height: number, color: (x: number, y: number) => readonly number[]): Pixels => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { const [r, g, b, a = 255] = color(x, y); data.set([r, g, b, a], (y * width + x) * 4); }
  return { data, width, height };
};
const pixel = ({ data, width }: Pixels, x: number, y: number) => [...data.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)];
const hex = (text: string) => Uint8Array.from(text.replace(/\s/g, '').match(/../g)!, (pair) => parseInt(pair, 16));
const text = (value: string) => new TextEncoder().encode(value);
const join = (...parts: Uint8Array[]) => Uint8Array.from(parts.flatMap((part) => [...part]));

test('photo filters keep the size and alpha, and do what they say', () => {
  for (const name of Object.keys(operations)) {
    const image = picture(9, 7, (x, y) => [x * 28, y * 36, 90, x === 0 ? 0 : 200]);
    applySteps(image, [[name, { amount: 40, second: 20 }]]);
    if (!/key|blur|pixelate/.test(name)) assert.equal(pixel(image, 4, 4)[3], 200, name);
    assert.equal(image.data.length, 9 * 7 * 4);
  }
  const one = (name: string, amount: number, color: number[], more = {}) => { const image = picture(1, 1, () => color); applySteps(image, [[name, { amount, ...more }]]); return pixel(image, 0, 0).slice(0, 3); };
  assert.deepEqual(one('invert', 100, [10, 20, 30]), [245, 235, 225]);
  assert.deepEqual(one('threshold', 50, [200, 200, 200]), [255, 255, 255]);
  assert.deepEqual(one('posterize', 2, [100, 200, 30]), [0, 255, 0]);
  assert.deepEqual(one('hue', 0, [12, 99, 201]), [12, 99, 201]);
  assert.deepEqual(one('duotone', 0, [0, 0, 0], { a: [1, 2, 3], b: [255, 255, 255] }), [1, 2, 3]);
  assert.equal(new Set(one('grayscale', 100, [255, 0, 0])).size, 1);
});

test('blur does not bring the colour of clear pixels into the edge', () => {
  const image = picture(12, 1, (x) => x < 6 ? [255, 0, 0, 255] : [0, 0, 0, 0]);
  blur(image, 1);
  assert.deepEqual(pixel(image, 5, 0).slice(0, 3), [255, 0, 0]);
  assert.ok(pixel(image, 5, 0)[3] < 255);
});

test('background removal: by colour anywhere, or only from the edge', () => {
  const ring = () => picture(7, 7, (x, y) => Math.max(Math.abs(x - 3), Math.abs(y - 3)) === 2 ? [0, 0, 0] : [255, 255, 255]);
  const everywhere = ring(), edge = ring();
  keyOut(everywhere, [255, 255, 255], 5, 0);
  keyFromEdges(edge, [255, 255, 255], 5);
  assert.deepEqual([pixel(everywhere, 0, 0)[3], pixel(everywhere, 3, 3)[3], pixel(everywhere, 1, 1)[3]], [0, 0, 255]);
  assert.deepEqual([pixel(edge, 0, 0)[3], pixel(edge, 3, 3)[3]], [0, 255]);
  assert.deepEqual(contentBox(ring(), 5), { left: 1, top: 1, width: 5, height: 5 });
  assert.equal(contentBox(picture(3, 3, () => [9, 9, 9]), 5), undefined);
});

test('main colours are ordered by share', () => {
  const colors = mainColors(picture(10, 10, (x) => x < 7 ? [200, 0, 0] : [0, 0, 200]), 2);
  assert.deepEqual(colors.map(({ color, share }) => [...color, share]), [[200, 0, 0, .7], [0, 0, 200, .3]]);
});

test('BMP, ICO and palette PNG files are well formed', async () => {
  const bmp = encodeBmp(picture(3, 2, () => [1, 2, 3])), view = new DataView(bmp.buffer);
  assert.deepEqual([view.getUint32(2, true), view.getInt32(18, true), view.getInt32(22, true), view.getUint16(28, true)], [54 + 24, 3, 2, 24]);
  assert.deepEqual([...bmp.subarray(54, 57)], [3, 2, 1]);
  const ico = encodeIco([{ size: 16, png: Uint8Array.of(1, 2) }, { size: 256, png: Uint8Array.of(3) }]);
  assert.deepEqual([ico[4], ico[6], ico[22], new DataView(ico.buffer).getUint32(34, true), ico.at(-1)], [2, 16, 0, 40, 3]);
  assert.equal(crc32(text('123456789')), 0xcbf43926);
  const png = new Uint8Array(await encodePalettePng(picture(5, 3, (x) => x % 2 ? [255, 0, 0] : [0, 0, 255]).data, 5, 3, 256).arrayBuffer());
  assert.equal(png[24], 1, 'two colours need one bit per pixel');
  const at = Buffer.from(png).indexOf('IDAT'), size = new DataView(png.buffer).getUint32(at - 4);
  assert.equal(inflateSync(png.subarray(at + 4, at + 4 + size)).length, 2 * 3);
});

/** TIFF block: orientation 6, camera "Cam", 21°1'30" N 105°51' W. */
const tiff = hex('4d4d002a 00000008 0003 010f 0002 00000004 43616d00 0112 0003 00000001 00060000 8825 0004 00000001 00000032 00000000'
  + '0004 0001 0002 00000002 4e000000 0002 0005 00000003 00000068 0003 0002 00000002 57000000 0004 0005 00000003 00000080 00000000'
  + '00000015 00000001 00000001 00000001 0000001e 00000001 00000069 00000001 00000033 00000001 00000000 00000001');
const segment = (marker: number, data: Uint8Array) => join(Uint8Array.of(0xff, marker, data.length + 2 >> 8, data.length + 2 & 255), data);
const jpeg = join(hex('ffd8'), segment(0xe0, text('JFIF\0')), segment(0xe1, join(text('Exif\0\0'), tiff)), segment(0xfe, text('secret note')), segment(0xe2, text('ICC_PROFILE\0..')), hex('ffda 0004 0000 1122 ffd9'));

test('EXIF is read, and removed without touching the picture', () => {
  const { tags, other } = readMetadata(jpeg), place = gpsPosition(tags)!;
  assert.equal(tags.get('Make'), 'Cam');
  assert.ok(Math.abs(place.latitude - 21.025) < 1e-9 && Math.abs(place.longitude + 105.85) < 1e-9);
  assert.deepEqual(other, ['Comment: secret note', 'ICC']);
  const clean = removeMetadata(jpeg)!, after = readMetadata(clean);
  // Orientation stays, or the photo would lie on its side.
  assert.deepEqual([...after.tags], [['Orientation', [6]]]);
  assert.deepEqual(after.other, ['ICC']);
  assert.ok(Buffer.from(clean).toString('hex').endsWith('ffda000400001122ffd9'));
  assert.equal(removeMetadata(text('not a picture')), undefined);
});
test('broken EXIF never throws', () => {
  for (let at = 0; at < jpeg.length; at++) { const bad = jpeg.slice(); bad[at] ^= 0xff; readMetadata(bad); removeMetadata(bad); readMetadata(jpeg.subarray(0, at)); }
});

test('file types come from the content', () => {
  const type = (bytes: Uint8Array) => detectType(bytes)?.[0];
  assert.equal(type(hex('89504e470d0a1a0a00')), 'PNG image');
  assert.equal(type(text('%PDF-1.7')), 'PDF document');
  assert.equal(type(text('Xin chào')), 'Text');
  assert.equal(type(text('<?xml version="1.0"?>\n<svg xmlns=""/>')), 'SVG image');
  assert.equal(type(join(hex('00000018'), text('ftypavif'))), 'AVIF image');
  assert.equal(type(join(hex('504b0304'), text('....word/document.xml'))), 'Word document');
  assert.equal(type(hex('00ff00fe99')), undefined);
});

test('names: unique in a ZIP, batch rename patterns', () => {
  assert.deepEqual(uniqueNames(['a.txt', 'A.txt', 'a.txt', 'b']), ['a.txt', 'A-2.txt', 'a-3.txt', 'b']);
  const base = { pattern: '{name}-{n}', find: '', replace: '', start: '9', digits: '2', letters: 'as' };
  assert.deepEqual(renamed(['x.JPG', 'y.png'], base), ['x-09.JPG', 'y-10.png']);
  assert.deepEqual(renamed(['Ảnh Đẹp.JPG'], { ...base, pattern: '{name}', letters: 'slug' }), ['anh-dep.jpg']);
  assert.deepEqual(renamed(['IMG_1.png'], { ...base, pattern: '{name}/{n}', find: 'IMG_', replace: '$&' }), ['$&1-09.png']);
});

test('screenshots join where they repeat', () => {
  const page = picture(64, 120, (x, y) => [x * 7 * (y + 3) % 256, y * 31 % 256, x * y % 256]);
  const cut = (top: number, height: number): Pixels => ({ data: page.data.slice(top * 64 * 4, (top + height) * 64 * 4), width: 64, height });
  assert.equal(overlap(cut(0, 70), cut(50, 70)), 20);
  assert.equal(overlap(cut(0, 50), cut(60, 50)), 0);
});

test('an encrypted file keeps its name and content', async () => {
  const sealed = await encryptBytes(wrapFile('báo cáo.pdf', Uint8Array.of(1, 2, 3)), 'secret pass');
  const opened = unwrapFile(await decryptBytes(sealed, 'secret pass'));
  assert.equal(opened.name, 'báo cáo.pdf');
  assert.deepEqual([...opened.bytes], [1, 2, 3]);
  assert.ok(!Buffer.from(sealed).includes('.pdf'));
});

test('font facts are read from WOFF and WOFF2 files', async () => {
  for (const [end, format] of [['woff', 'WOFF'], ['woff2', 'WOFF2']]) {
    const bytes = readFileSync(new URL(`../node_modules/@fontsource/be-vietnam-pro/files/be-vietnam-pro-vietnamese-600-normal.${end}`, import.meta.url));
    const font = await readFont(new Uint8Array(bytes).buffer);
    assert.equal(font.format, format);
    assert.match(font.names.get(1) ?? '', /^Be Vietnam Pro/);
    assert.equal(font.weight, 600);
    assert.ok(font.characters.has('ộ'.codePointAt(0)!) && !font.characters.has('я'.codePointAt(0)!));
    assert.ok(font.tables.includes('glyf') && font.glyphs! > 50);
  }
  await assert.rejects(readFont(text('not a font at all').buffer as ArrayBuffer), /not a font/);
});

test('a folder tree adds up sizes and draws every level', () => {
  const tree = buildTree([{ path: 'site/index.html', size: 5 }, { path: 'site/img/b10.png', size: 20 }, { path: 'site/img/b2.png', size: 10 }]);
  assert.deepEqual(allFolders(tree).map(({ path, depth, folder }) => [path, depth, folder.size, folder.files]), [['site', 1, 35, 3], ['site/img', 2, 30, 2]]);
  assert.deepEqual(drawTree(tree, 3), ['└── site/', '    ├── img/', '    │   ├── b2.png', '    │   └── b10.png', '    └── index.html']);
  assert.deepEqual(drawTree(tree, 2), ['└── site/', '    ├── img/', '    └── index.html']);
});

test('long text is broken into lines that fit', () => {
  assert.deepEqual(wrapText('one two three', 45, '10px x', 10), ['one two', 'three']);
  assert.deepEqual(wrapText('abcdefghijkl', 33, '10px x', 10), ['abcdef', 'ghijkl']);
  assert.deepEqual(wrapText('one two three four', 45, '10px x', 10, 2), ['one two', 'three…']);
});
