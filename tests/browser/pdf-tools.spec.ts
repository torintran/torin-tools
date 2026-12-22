import AxeBuilder from '@axe-core/playwright';
import { PDFDocument, StandardFonts } from '@cantoo/pdf-lib';
import { expect, test, type Page } from '@playwright/test';
import { zipSync, strToU8 } from 'fflate';
import { readFile } from 'node:fs/promises';

async function pdf(name: string, texts: readonly string[]) {
  const document = await PDFDocument.create(), font = await document.embedFont(StandardFonts.Helvetica);
  for (const text of texts) document.addPage([300, 400]).drawText(text, { font, size: 24, x: 30, y: 340 });
  return { name, mimeType: 'application/pdf', buffer: Buffer.from(await document.save()) };
}
const choose = (page: Page, files: Awaited<ReturnType<typeof pdf>>[]) => page.locator('input[type=file]').first().setInputFiles(files);
async function save(page: Page) {
  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).last().click();
  return readFile(await (await waiting).path());
}
async function drag(page: Page) {
  const stage = page.locator('.region-stage');
  await expect(page.getByLabel('From the left')).toBeVisible();
  await stage.scrollIntoViewIfNeeded();
  const box = (await stage.boundingBox())!;
  await page.mouse.move(box.x + 3, box.y + 3);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .9, box.y + box.height * .2, { steps: 4 });
  await page.mouse.up();
}

test('merges PDFs in the chosen order', async ({ page }) => {
  await page.goto('/merge-pdf/');
  await choose(page, [await pdf('a.pdf', ['One', 'Two']), await pdf('b.pdf', ['Three'])]);
  await page.getByRole('button', { name: 'Merge PDFs' }).click();
  await expect(page.locator('.file-result')).toContainText('3 pages');
  expect((await PDFDocument.load(await save(page))).getPageCount()).toBe(3);
});

test('picks pages by pressing them and arranges them with buttons', async ({ page }) => {
  await page.goto('/extract-pdf-pages/');
  await choose(page, [await pdf('a.pdf', ['One', 'Two', 'Three'])]);
  await page.getByRole('button', { name: 'Page 3', exact: true }).click();
  await expect(page.getByLabel('Pages', { exact: true }).first()).toHaveValue('3');
  await expect(page.locator('.file-result')).toContainText('a-pages.pdf');
  await page.goto('/organize-pdf/');
  await choose(page, [await pdf('a.pdf', ['One', 'Two', 'Three'])]);
  await page.getByRole('button', { name: 'Turn page 1' }).click();
  await page.getByRole('button', { name: 'Move page 1 later' }).click();
  await page.getByRole('button', { name: 'Remove page 3' }).click();
  await expect(page.getByLabel('Page order', { exact: true })).toHaveValue('2, 1r90');
  await expect(page.locator('.file-result')).toContainText('2 pages');
  expect((await PDFDocument.load(await save(page))).getPages().map((item) => item.getRotation().angle)).toEqual([0, 90]);
});

test('reads text with the built-in fonts and draws pages', async ({ page }) => {
  await page.goto('/pdf-to-text/');
  await choose(page, [await pdf('a.pdf', ['Hello there', 'Second page'])]);
  await expect(page.locator('textarea[readonly]')).toHaveValue(/Hello there[\s\S]+Second page/);
  await page.goto('/pdf-viewer/');
  await choose(page, [await pdf('a.pdf', ['One', 'Two'])]);
  await expect(page.locator('.viewer-stage canvas')).toHaveAttribute('aria-label', 'Page 1');
  await page.locator('.viewer-stage').press('ArrowRight');
  await expect(page.locator('.viewer-stage canvas')).toHaveAttribute('aria-label', 'Page 2');
  await expect(page.getByLabel('Page number')).toHaveValue('2');
});

test('redaction leaves no text in the file', async ({ page }) => {
  await page.goto('/redact-pdf/');
  await choose(page, [await pdf('secret.pdf', ['Top secret', 'Other'])]);
  await drag(page);
  await page.getByRole('button', { name: 'Redact', exact: true }).click();
  await expect(page.locator('.file-result')).toContainText('secret-redacted.pdf');
  const buffer = await save(page);
  await page.goto('/pdf-to-text/');
  await choose(page, [{ name: 'out.pdf', mimeType: 'application/pdf', buffer }]);
  await expect(page.locator('.tool-feedback, .file-note, .hint').filter({ hasText: /no text|picture|scan/i }).first()).toBeVisible();
});

test('locks a PDF, asks for the password, and unlocks it', async ({ page }) => {
  await page.goto('/protect-pdf/');
  await choose(page, [await pdf('a.pdf', ['One'])]);
  await page.getByLabel('Password to open', { exact: true }).fill('mở-123');
  await page.getByRole('button', { name: 'Protect', exact: true }).click();
  await expect(page.locator('.file-result')).toContainText('a-protected.pdf');
  const locked = { name: 'locked.pdf', mimeType: 'application/pdf', buffer: await save(page) };
  await page.goto('/pdf-to-text/');
  await choose(page, [locked]);
  await expect(page.locator('.tool-feedback')).toContainText('is protected');
  await page.goto('/unlock-pdf/');
  await choose(page, [locked]);
  await page.getByLabel('Password', { exact: true }).fill('mở-123');
  await page.getByRole('button', { name: 'Unlock', exact: true }).click();
  await expect(page.locator('.file-result')).toContainText('locked-unlocked.pdf');
  expect((await PDFDocument.load(await save(page))).getPageCount()).toBe(1);
});

test('stamps letters outside the built-in font instead of question marks', async ({ page }) => {
  await page.goto('/watermark-pdf/');
  await choose(page, [await pdf('a.pdf', ['One'])]);
  await page.getByLabel('Watermark text').fill('BẢO MẬT');
  await expect(page.locator('.file-result')).toContainText('a-watermark.pdf');
  // Vietnamese is placed as a picture.
  await expect.poll(async () => (await save(page)).toString('latin1').includes('/Image')).toBe(true);
});

test('turns HTML and Word files into a sheet without running anything in them', async ({ page }) => {
  await page.goto('/html-to-pdf/');
  await page.getByLabel('HTML', { exact: true }).fill('<h1>Plan</h1><img src="https://example.com/x.png" alt="logo" onerror="document.title=1"><script>document.title=2</script><a href="javascript:alert(1)">go</a><p style="color:red" onclick="x()">Hi</p>');
  const sheet = page.locator('.sheet');
  await expect(sheet).toContainText('Hi');
  expect(await sheet.innerHTML()).toBe('<h1>Plan</h1>logo<a>go</a><p>Hi</p>');
  const paragraph = '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Kế hoạch</w:t></w:r></w:p>';
  const docx = zipSync({
    '[Content_Types].xml': strToU8('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
    '_rels/.rels': strToU8('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
    'word/document.xml': strToU8(`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraph}<w:p><w:r><w:t>Text</w:t></w:r></w:p></w:body></w:document>`),
  });
  const word = { name: 'plan.docx', mimeType: 'application/octet-stream', buffer: Buffer.from(docx) };
  await page.goto('/docx-to-pdf/');
  await choose(page, [word]);
  await expect(page.locator('.sheet')).toContainText('Text');
  await page.goto('/docx-to-markdown/');
  await choose(page, [word]);
  await expect(page.locator('textarea[readonly]')).toHaveValue(/Kế hoạch\s+Text/);
});

test('page picker, signing and viewer have no accessibility problems', async ({ page }) => {
  for (const id of ['organize-pdf', 'split-pdf', 'sign-pdf', 'pdf-viewer', 'extract-pdf-pages']) {
    await page.goto(`/${id}/`);
    await choose(page, [await pdf('a.pdf', ['One', 'Two'])]);
    await page.waitForTimeout(400);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((item) => `${id}: ${item.id} ${item.nodes[0].html}`)).toEqual([]);
  }
});
