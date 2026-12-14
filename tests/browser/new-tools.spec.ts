import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const fixture = (path: string) => readFileSync(new URL('../fixtures/' + path, import.meta.url), 'utf8');

test('Hash Generator hashes text as you type, finds a matching checksum and computes HMAC', async ({ page }) => {
  await page.goto('/hash-generator/');
  await page.getByLabel('Input', { exact: true }).fill('abc');
  await expect(page.getByRole('textbox', { name: 'SHA-256', exact: true }))
    .toHaveValue('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  await page.getByLabel('Compare with checksum').fill('A9993E364706816ABA3E25717850C26C9CD0D89D');
  await expect(page.getByText('The checksum matches SHA-1.')).toBeVisible();
  await page.getByRole('button', { name: 'HMAC', exact: true }).click();
  await page.getByLabel('Secret key').fill('Jefe');
  await page.getByLabel('Input', { exact: true }).fill('what do ya want for nothing?');
  await expect(page.getByRole('textbox', { name: 'HMAC-SHA-256', exact: true }))
    .toHaveValue('5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843');
  await expect(page).toHaveURL(/\/hash-generator\/#mode=hmac$/);
  await page.getByRole('combobox', { name: 'Input encoding' }).click();
  await page.getByRole('option', { name: 'Hex' }).click();
  await page.getByLabel('Input', { exact: true }).fill('zz');
  await expect(page.getByText('Input is not valid hex.', { exact: false })).toBeVisible();
});

test('Hash Generator hashes a dropped file', async ({ page }) => {
  await page.goto('/hash-generator/#source=file');
  await page.locator('input[type=file]').setInputFiles({ name: 'abc.txt', mimeType: 'text/plain', buffer: Buffer.from('abc') });
  await expect(page.getByRole('textbox', { name: 'MD5', exact: true })).toHaveValue('900150983cd24fb0d6963f7d28e17f72');
});

test('Certificate Decoder decodes a chain and refuses private keys', async ({ page }) => {
  await page.goto('/certificate-decoder/');
  await page.getByLabel('Certificate (PEM or Base64)').fill(fixture('x509/chain.pem'));
  await expect(page.getByText('3 certificates found.', { exact: false })).toBeVisible();
  await expect(page.getByRole('heading', { name: /tools\.example\.com/ })).toBeVisible();
  await expect(page.getByText('Signed by the next certificate in the chain.')).toHaveCount(2);
  await expect(page.getByText('Self-signed: the signature verifies with its own key.')).toBeVisible();
  await expect(page.getByText('44:C0:D0:5F:22:50:7D:4A', { exact: false })).toBeVisible();
  await page.getByLabel('Certificate (PEM or Base64)').fill('-----BEGIN PRIVATE KEY-----\nMIIB\n-----END PRIVATE KEY-----');
  await expect(page.getByText('This is a private key (PRIVATE KEY), not a certificate.', { exact: false })).toBeVisible();
});

test('Password Generator creates passwords that follow the settings', async ({ page }) => {
  await page.goto('/password-generator/#length=12&count=5&symbols=0');
  const output = page.getByLabel('Output');
  await expect(output).toHaveValue(/^([A-Za-z0-9]{12}\n){4}[A-Za-z0-9]{12}$/);
  const first = await output.inputValue();
  await page.getByRole('button', { name: 'Generate passwords' }).click();
  await expect(output).not.toHaveValue(first);
  await page.getByRole('button', { name: 'API key / secret' }).click();
  await expect(output).toHaveValue(/^([0-9a-f]{64}\n){4}[0-9a-f]{64}$/);
  await expect(page.getByText('About 256 bits of entropy.')).toBeVisible();
  const storage = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  expect(storage).not.toContain((await output.inputValue()).slice(0, 16));
});

test('Regex Tester highlights matches, lists groups, replaces, and stops a runaway pattern', async ({ page }) => {
  await page.goto('/regex-tester/');
  await page.getByLabel('Regular expression').fill('(?<year>\\d{4})-(\\d{2})');
  await page.getByLabel('Test string').fill('Released 2024-05, patched 2025-06.');
  await expect(page.getByText('2 matches. Capture groups: 2.')).toBeVisible();
  await expect(page.locator('.regex-preview mark')).toHaveText(['2024-05', '2025-06']);
  await expect(page.getByRole('table', { name: 'Match details' })).toContainText('year');

  await page.getByLabel('Regular expression').fill('(');
  await expect(page.getByText('This is not a valid JavaScript regular expression.')).toBeVisible();

  await page.getByRole('button', { name: 'Replace', exact: true }).click();
  await expect(page).toHaveURL(/#mode=replace$/);
  await page.getByLabel('Regular expression').fill('(\\d{4})-(\\d{2})');
  await page.getByLabel('Replacement').fill('$2/$1');
  await expect(page.getByLabel('Output')).toHaveValue('Released 05/2024, patched 06/2025.');

  await page.getByLabel('Regular expression').fill('^(a+)+$');
  await page.getByLabel('Test string').fill('a'.repeat(40) + '!');
  await expect(page.getByText('Matching took longer than 1 second and was stopped.')).toBeVisible({ timeout: 5000 });
  await page.getByLabel('Test string').fill('aaa');
  // The worker restarts after a timeout; there is no group 2, so $2 stays literal as in JavaScript.
  await expect(page.getByLabel('Output')).toHaveValue('$2/aaa');
});

test('Cron Expression Parser explains a schedule and lists next runs in a chosen zone', async ({ page }) => {
  await page.goto('/cron-expression-parser/#zone=UTC');
  await page.getByLabel('Cron expression').fill('0 9 * * 1-5');
  await expect(page.locator('.cron-description')).toHaveText('At 09:00, Monday through Friday');
  await expect(page.locator('.cron-runs li')).toHaveCount(5);
  await expect(page.locator('.cron-runs li').first()).toContainText('09:00');
  await page.getByLabel('Cron expression').fill('0 0 30 2 *');
  await expect(page.getByText('This schedule never runs in the next 5 years')).toBeVisible();
  await page.getByLabel('Cron expression').fill('@reboot');
  await expect(page.getByText(/@reboot runs once/)).toBeVisible();
  await page.goto('/vi/cron-expression-parser/');
  await page.getByRole('button', { name: '0 9 * * 1-5' }).click();
  await expect(page.locator('.cron-description')).toContainText('Thứ 2 đến Thứ 6');
});

test('JSON ↔ YAML ↔ CSV keeps the input while the direction moves between its own pages', async ({ page }) => {
  await page.goto('/json-to-yaml/');
  await expect(page.locator('h1')).toHaveText('JSON to YAML Converter');
  await page.getByLabel('JSON input').fill('[{"name":"Ada","role":{"title":"Engineer"},"zip":"007"}]');
  await expect(page.getByLabel('YAML output')).toHaveValue('- name: Ada\n  role:\n    title: Engineer\n  zip: "007"\n');

  await page.getByRole('combobox', { name: 'To' }).click();
  await page.getByRole('option', { name: 'CSV' }).click();
  await expect(page).toHaveURL(/\/json-to-csv\/$/);
  await expect(page.locator('h1')).toHaveText('JSON to CSV Converter');
  await expect(page.getByLabel('CSV output')).toHaveValue('name,role.title,zip\nAda,Engineer,007');

  await page.getByRole('button', { name: 'Swap direction' }).click();
  await expect(page).toHaveURL(/\/csv-to-json\/$/);
  await expect(page.getByLabel('JSON output')).toHaveValue('[\n  {\n    "name": "Ada",\n    "role": {\n      "title": "Engineer"\n    },\n    "zip": "007"\n  }\n]');

  await page.goto('/vi/yaml-to-json/');
  await expect(page.locator('h1')).toHaveText('Chuyển YAML sang JSON');
  await page.getByLabel('Dữ liệu YAML').fill('a: [1, 2\nb: 3');
  await expect(page.getByText(/Đây không phải YAML hợp lệ\. \(dòng 2/)).toBeVisible();
});

test('SQL Formatter formats as you type and points at syntax errors', async ({ page }) => {
  await page.goto('/sql-formatter/#dialect=postgresql');
  await page.getByLabel('Input').fill('select id, name::text from users where id = $1; select 1');
  await expect(page.getByLabel('Output')).toHaveValue('SELECT\n  id,\n  name::text\nFROM\n  users\nWHERE\n  id = $1;\n\nSELECT\n  1');
  await page.getByRole('combobox', { name: 'Keywords' }).click();
  await page.getByRole('option', { name: 'lowercase' }).click();
  await expect(page).toHaveURL(/#dialect=postgresql&keywords=lower$/);
  await expect(page.getByLabel('Output')).toHaveValue(/^select\n {2}id,/);
  await page.getByLabel('Input').fill("select\n'unterminated");
  await expect(page.getByText('This SQL could not be formatted. (line 2, column 1)')).toBeVisible();
});

test('HTML entities encode, decode and spot double encoding', async ({ page }) => {
  await page.goto('/html-entities/');
  await page.getByLabel('Input', { exact: true }).fill('<p>Fish & chips</p>');
  await expect(page.getByLabel('Output', { exact: true })).toHaveValue('&lt;p&gt;Fish &amp; chips&lt;/p&gt;');
  await page.getByRole('button', { name: 'Decode', exact: true }).click();
  await page.getByLabel('Input', { exact: true }).fill('&amp;lt;b&amp;gt; &eacute;');
  await expect(page.getByLabel('Output', { exact: true })).toHaveValue('&lt;b&gt; é');
  await page.getByRole('button', { name: 'Decode again' }).click();
  await expect(page.getByLabel('Output', { exact: true })).toHaveValue('<b> é');
});

test('Case converter shows every style and makes Vietnamese slugs', async ({ page }) => {
  await page.goto('/case-converter/');
  await page.getByLabel('Input', { exact: true }).fill('XMLHttpRequest handler v2');
  await expect(page.getByRole('textbox', { name: 'kebab-case', exact: true })).toHaveValue('xml-http-request-handler-v2');
  await expect(page.getByRole('textbox', { name: 'CONSTANT_CASE', exact: true })).toHaveValue('XML_HTTP_REQUEST_HANDLER_V2');
  await page.getByRole('button', { name: 'URL slug' }).click();
  await page.getByLabel('Input', { exact: true }).fill('Bài viết đầu tiên của tôi 😀');
  await expect(page.getByLabel('Output', { exact: true })).toHaveValue('bai-viet-dau-tien-cua-toi');
});

test('Number base converter handles prefixes, big numbers and invalid digits', async ({ page }) => {
  await page.goto('/number-base-converter/#group=0');
  await page.getByLabel('Number', { exact: true }).fill('0xFF');
  await expect(page.getByRole('textbox', { name: 'Decimal', exact: true })).toHaveValue('255');
  await expect(page.getByRole('textbox', { name: 'Binary', exact: true })).toHaveValue('11111111');
  await page.getByLabel('Number', { exact: true }).fill('-1');
  await expect(page.getByRole('textbox', { name: "Two's complement, 32-bit (hex)" })).toHaveValue('FFFFFFFF');
  await page.getByLabel('Number', { exact: true }).fill('0b102');
  await expect(page.getByText(/2.? at position 5 is not a digit in this base\./)).toBeVisible();
});

test('Color converter reads any CSS color and reports contrast', async ({ page }) => {
  await page.goto('/color-converter/');
  await page.getByLabel('Color', { exact: true }).fill('rebeccapurple');
  await expect(page.getByRole('textbox', { name: 'HEX', exact: true })).toHaveValue('#663399');
  await expect(page.getByRole('textbox', { name: 'HSL', exact: true })).toHaveValue('hsl(270 50% 40%)');
  await expect(page.locator('.color-contrast li').first()).toContainText("As text on white: 8.41:1 · passes AAA");
  await page.getByLabel('Color', { exact: true }).fill('not a color');
  await expect(page.getByText('This is not a CSS color this tool can read.')).toBeVisible();
});

test('QR code generator draws a code, warns about inverted colors and downloads SVG', async ({ page }) => {
  await page.goto('/qr-code-generator/');
  await page.getByLabel('Text or link').fill('https://example.com');
  await expect(page.getByRole('img', { name: 'QR code, version 2' })).toBeVisible();
  await page.getByLabel('Foreground').fill('#FFFFFF');
  await page.getByLabel('Background').fill('#000000');
  await expect(page.getByText('The code is lighter than its background.')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download SVG' }).click();
  expect((await download).suggestedFilename()).toBe('qr-code.svg');
  await page.getByLabel('Text or link').fill('x'.repeat(2400));
  await expect(page.getByText(/holds at most 2,331 bytes/)).toBeVisible();
});
