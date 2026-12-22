import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { readFile } from 'node:fs/promises';
import { crc32, deflateSync } from 'node:zlib';
import { encode } from 'uqr';

type Color = readonly [number, number, number];
function chunk(type: string, data: Buffer) {
  const body = Buffer.concat([Buffer.from(type), data]), size = Buffer.alloc(4), sum = Buffer.alloc(4);
  size.writeUInt32BE(data.length);
  sum.writeUInt32BE(crc32(body));
  return Buffer.concat([size, body, sum]);
}
function png(name: string, width: number, height: number, color: (x: number, y: number) => Color) {
  const header = Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 8, 2, 0, 0, 0]), rows = Buffer.alloc((width * 3 + 1) * height);
  header.writeUInt32BE(width); header.writeUInt32BE(height, 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) rows.set(color(x, y), y * (width * 3 + 1) + 1 + x * 3);
  return { name, mimeType: 'image/png', buffer: Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]) };
}
const halves = () => png('halves.png', 80, 40, (x) => x < 40 ? [255, 0, 0] : [0, 0, 255]);
const choose = (page: Page, files: ReturnType<typeof png>[]) => page.locator('input[type=file]').setInputFiles(files);
const result = (page: Page) => page.locator('.file-result').first();
/** Size and one pixel of the first result picture. */
const look = (page: Page, x: number, y: number) => page.locator('.file-result img').first().evaluate(async (image: HTMLImageElement, [x, y]) => {
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
  const pen = canvas.getContext('2d')!;
  pen.drawImage(image, 0, 0);
  return { size: [canvas.width, canvas.height], pixel: [...pen.getImageData(x, y, 1, 1).data] };
}, [x, y]);

test('converts pictures and downloads them all as a ZIP', async ({ page }) => {
  await page.goto('/png-to-jpg/');
  await choose(page, [halves(), halves()]);
  await expect(page.locator('.file-result')).toHaveCount(2);
  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download all (ZIP)' }).click();
  const files = unzipSync(await readFile(await (await waiting).path()));
  expect(Object.keys(files)).toEqual(['halves.jpg', 'halves-2.jpg']);
  expect([...files['halves.jpg'].subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
});

test('crops by dragging and by typing pixels', async ({ page }) => {
  await page.goto('/image-cropper/');
  await choose(page, [halves()]);
  const stage = page.locator('.region-stage');
  await expect(page.getByLabel('From the left')).toBeVisible();
  await stage.scrollIntoViewIfNeeded();
  const box = (await stage.boundingBox())!;
  await page.mouse.move(box.x + box.width * .75, box.y + box.height * .25);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 1, box.y + box.height - 1, { steps: 3 });
  await page.mouse.up();
  await expect(page.getByLabel('From the left')).toHaveValue('60');
  await expect.poll(async () => (await look(page, 0, 0)).pixel).toEqual([0, 0, 255, 255]);
  await page.getByLabel('From the left').fill('10');
  await page.getByLabel('Width', { exact: true }).fill('20');
  await expect(result(page)).toContainText('20 × ');
  await expect.poll(async () => (await look(page, 0, 0)).pixel).toEqual([255, 0, 0, 255]);
});

test('redaction replaces the pixels, filters run in the worker', async ({ page }) => {
  await page.goto('/redact-image/');
  await choose(page, [halves()]);
  await page.getByRole('button', { name: 'Add area' }).click();
  await expect.poll(async () => (await look(page, 40, 20)).pixel).toEqual([0, 0, 0, 255]);
  expect((await look(page, 2, 2)).pixel).toEqual([255, 0, 0, 255]);
  await page.goto('/invert-image/');
  await choose(page, [halves()]);
  await expect.poll(async () => (await look(page, 2, 2)).pixel).toEqual([0, 255, 255, 255]);
});

test('makes a GIF and takes it apart again', async ({ page }) => {
  await page.goto('/gif-maker/');
  await choose(page, [halves(), png('green.png', 80, 40, () => [0, 200, 0])]);
  await page.getByLabel('Width').fill('80');
  await expect(page.locator('.file-result')).toHaveCount(0);
  await page.getByRole('button', { name: 'Make GIF' }).click();
  await expect(result(page)).toContainText('80 × 40 px · 2 frames');
  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const gif = await readFile(await (await waiting).path());
  await page.goto('/gif-to-frames/');
  await page.locator('input[type=file]').setInputFiles({ name: 'made.gif', mimeType: 'image/gif', buffer: gif });
  await expect(page.locator('.file-result')).toHaveCount(2);
  expect((await look(page, 2, 2)).pixel).toEqual([255, 0, 0, 255]);
});

test('reads a QR code from a pasted screenshot', async ({ page }) => {
  const { data, size } = encode('https://example.com/xin-chào'), code = png('qr.png', size * 5 + 40, size * 5 + 40, (x, y) => data[Math.floor((y - 20) / 5)]?.[Math.floor((x - 20) / 5)] ? [0, 0, 0] : [255, 255, 255]);
  await page.goto('/qr-code-scanner/');
  await expect(page.locator('.file-dropzone')).toBeVisible();
  await page.evaluate((bytes) => {
    const clipboardData = new DataTransfer();
    clipboardData.items.add(new File([new Uint8Array(bytes)], 'image.png', { type: 'image/png' }));
    dispatchEvent(new ClipboardEvent('paste', { clipboardData, cancelable: true }));
  }, [...code.buffer]);
  await expect(page.getByRole('textbox', { name: 'Output' })).toHaveValue('https://example.com/xin-chào');
});

test('encrypts a file, and only the right password opens it', async ({ page }) => {
  await page.goto('/encrypt-file/');
  await page.locator('input[type=file]').setInputFiles({ name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('bí mật') });
  await page.getByLabel('Password', { exact: true }).fill('correct horse');
  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Encrypt', exact: true }).click();
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const sealed = await readFile(await (await waiting).path());
  await page.goto('/decrypt-file/');
  await page.locator('input[type=file]').setInputFiles({ name: 'note.txt.enc', mimeType: '', buffer: sealed });
  await page.getByLabel('Password', { exact: true }).fill('wrong');
  await page.getByRole('button', { name: 'Decrypt', exact: true }).click();
  await expect(page.locator('.tool-feedback')).toContainText('Wrong password');
  await page.getByLabel('Password', { exact: true }).fill('correct horse');
  await page.getByRole('button', { name: 'Decrypt', exact: true }).click();
  await expect(result(page)).toContainText('note.txt');
});

test('refuses other kinds of files and broken pictures with a clear message', async ({ page }) => {
  await page.goto('/image-resizer/');
  await page.locator('input[type=file]').setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
  await expect(page.locator('.tool-feedback')).toContainText('not of a kind');
  await page.goto('/image-converter/');
  await page.locator('input[type=file]').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('x') });
  await expect(page.locator('.tool-feedback')).toContainText('“broken.png” is not a picture');
});

test('file tools stay accessible with files, areas and results', async ({ page }) => {
  for (const [path, count] of [['/merge-images/', 2], ['/redact-image/', 1], ['/vi/favicon-generator/', 1], ['/image-dimensions-checker/', 1]] as const) {
    await page.goto(path);
    await choose(page, count === 2 ? [halves(), halves()] : [halves()]);
    if (path.includes('redact')) await page.getByRole('button', { name: 'Add area' }).click();
    await expect(page.locator('.file-result, table').first()).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map(({ id, nodes }) => id + ': ' + nodes.map((node) => node.target.join(' ')).join(', '))).toEqual([]);
  }
});

test('font tools read a WOFF2 file and draw text with it', async ({ page }) => {
  const font = 'node_modules/@fontsource/be-vietnam-pro/files/be-vietnam-pro-latin-600-normal.woff2';
  await page.goto('/font-inspector/');
  await page.locator('input[type=file]').setInputFiles(font);
  await expect(page.getByRole('textbox', { name: 'Output' })).toHaveValue(/font-family: "Be Vietnam Pro SemiBold"/);
  await expect(page.getByRole('row', { name: /^English 100%/ })).toBeVisible();
  await page.goto('/font-previewer/');
  await page.locator('input[type=file]').setInputFiles(font);
  await expect(result(page)).toContainText('-preview.png');
});

test('folder inspector draws the tree of a chosen folder', async ({ page }) => {
  await page.goto('/folder-inspector/');
  await page.locator('input[type=file]').setInputFiles('tests/fixtures/x509');
  await expect(page.getByRole('textbox', { name: 'Output' })).toHaveValue(/^x509\/ .*\n├── /);
  await expect(page.getByRole('row', { name: /^x509 .* 100%$/ })).toBeVisible();
});
