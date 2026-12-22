import { expect, test, type Page } from '@playwright/test';

async function homeSearch(page: Page, query: string, label = 'Find a tool') {
  await page.getByRole('searchbox', { name: label }).fill(query);
  return page.locator('.tool-card-title').allTextContents();
}

test('search tolerates spacing, synonyms and Vietnamese without diacritics, and suggests tools when empty', async ({ page }) => {
  await page.goto('/');
  expect(await homeSearch(page, 'base 64')).toContain('Base64 Encode / Decode');
  expect(await homeSearch(page, 'b64')).toContain('Base64 Encode / Decode');
  expect(await homeSearch(page, 'uuid v4')).toEqual(['UUID Generator']);
  expect(await homeSearch(page, 'epoch')).toContain('Date-Time Converter');
  await homeSearch(page, 'xyz123');
  await expect(page.getByText('No tools match “xyz123”.')).toBeVisible();
  await expect(page.locator('.catalog-empty').getByRole('link', { name: 'JSON Formatter' })).toBeVisible();
  await page.getByRole('button', { name: 'Show all tools' }).click();
  await expect(page.locator('.tool-card')).not.toHaveCount(0);
  await page.getByRole('button', { name: 'VI', exact: true }).click();
  expect(await homeSearch(page, 'giai ma', 'Tìm công cụ')).toEqual(expect.arrayContaining(['Giải mã JWT', 'Mã hóa / giải mã Base64']));
});

test('Date-time accepts ISO input by default and offers Auto detect after a fixed-format mismatch', async ({ page }) => {
  await page.goto('/date-time-converter/');
  const input = page.getByRole('textbox', { name: 'Date or timestamp' });
  await input.fill('2026-12-02T14:30:00+07:00');
  await expect(page.getByRole('textbox', { name: 'Unix timestamp (seconds)' })).toHaveValue('1796196600');
  await page.getByRole('combobox', { name: 'Input format' }).click();
  await page.getByRole('option', { name: 'Unix timestamp (milliseconds)' }).click();
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText('Enter a Unix timestamp in milliseconds (digits only).')).toBeVisible();
  await page.getByRole('button', { name: 'Switch to Auto detect' }).click();
  await expect(page.getByRole('textbox', { name: 'Unix timestamp (seconds)' })).toHaveValue('1796196600');
});

test('JSON warns about precision loss on Output and fixes trailing commas in one click', async ({ page }) => {
  await page.goto('/json-formatter/');
  const input = page.getByRole('textbox', { name: 'Input', exact: true });
  await input.fill('{"id": 12345678901234567890}');
  await expect(page.getByText('Line 1: 12345678901234567890 → 12345678901234567000')).toBeVisible();
  await input.fill('{"a": 1,}');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await page.getByRole('button', { name: 'Allow comments & trailing commas' }).click();
  await expect(page.getByLabel('Output')).toHaveValue('{\n  "a": 1\n}');
  await expect(page).toHaveURL(/\/json-formatter\/#jsonc=1$/);
  await page.getByRole('checkbox', { name: 'Auto-convert' }).uncheck();
  await input.fill('');
  await page.getByRole('button', { name: 'Format JSON' }).click();
  await expect(page.getByText('Paste JSON into Input to format it.')).toBeVisible();
  await expect(input).not.toHaveAttribute('aria-invalid', 'true');
});

test('Temperature accepts a decimal comma and offers Copy and Clear', async ({ page }) => {
  await page.addInitScript(() => {
    let text = '';
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (value: string) => { text = value; }, readText: async () => text } });
  });
  await page.goto('/temperature-converter/');
  await page.getByRole('textbox', { name: 'Temperature' }).fill('36,6');
  await expect(page.getByRole('textbox', { name: '°F' })).toHaveValue('97.88');
  await page.getByRole('button', { name: 'Copy °F' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('97.88');
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(page.getByRole('textbox', { name: 'Temperature' })).toHaveValue('');
});

test('JWT only warns about an unverified signature after decoding and explains missing parts', async ({ page }) => {
  await page.goto('/jwt/');
  await expect(page.getByText('Decoded only.', { exact: false })).toHaveCount(0);
  await page.getByLabel('Signed JWT').fill('abc.def');
  await expect(page.getByText('This token has 2 part(s).', { exact: false })).toBeVisible();
  await page.getByLabel('Signed JWT').fill('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.YQ');
  await expect(page.getByText('Decoded only.', { exact: false })).toBeVisible();
});

test('recent and pinned tools keep only tool IDs and URL options restore settings', async ({ page }) => {
  await page.goto('/uuid/#version=v4&count=3');
  await expect(page.getByRole('button', { name: 'v4', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('spinbutton', { name: 'Quantity (1–100)' })).toHaveValue('3');
  await page.getByRole('button', { name: 'Generate UUIDs' }).click();
  await expect(page.getByLabel('Output')).toHaveValue(/^([0-9a-f-]{36}\n){2}[0-9a-f-]{36}$/);
  await page.getByRole('button', { name: 'Pin', exact: true }).click();
  await page.goto('/text-diff/');
  await page.getByRole('button', { name: 'Compare texts' }).click();
  await expect(page.getByText('Enter text in both boxes to compare.')).toBeVisible();
  await page.goto('/');
  await page.reload();
  await expect(page.getByRole('region', { name: 'Pinned' }).getByRole('link', { name: 'UUID Generator' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Recently used' }).getByRole('link', { name: 'Text Diff' })).toBeVisible();
  const stored = await page.evaluate(() => ({ ...localStorage }));
  expect(Object.keys(stored)).toEqual(['torin.tools.v1']);
  expect(JSON.parse(stored['torin.tools.v1'])).toEqual({ recent: ['text-diff', 'uuid'], pinned: ['uuid'] });
});

test('desktop sidebar keeps one group open and uses buttons for group toggles', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The desktop sidebar is hidden on phones.');
  await page.goto('/json-formatter/');
  const nav = page.getByRole('navigation', { name: 'Navigation' });
  const developer = nav.getByRole('button', { name: 'Developer' });
  const encoding = nav.getByRole('button', { name: 'Encoding' });
  await expect(developer).toHaveAttribute('aria-expanded', 'true');
  await encoding.click();
  await expect(encoding).toHaveAttribute('aria-expanded', 'true');
  await expect(developer).toHaveAttribute('aria-expanded', 'false');
});

test('on phones the input is in the first screen and search opens from the top bar', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Phone layout only.');
  await page.goto('/json-formatter/');
  const box = await page.getByRole('textbox', { name: 'Input', exact: true }).boundingBox();
  expect(box!.y).toBeLessThan(page.viewportSize()!.height - 60);
  await page.getByRole('button', { name: 'Search tools', exact: true }).click();
  const search = page.getByRole('combobox', { name: 'Quick search' });
  await expect(search).toBeFocused();
  await search.fill('jwt');
  await page.getByRole('option', { name: /JWT Decoder/ }).click();
  await expect(page).toHaveURL(/\/jwt\/$/);
});

test('generators open with a result; input tools open empty and load an example on request', async ({ page }) => {
  await page.goto('/uuid/');
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
  await expect(page.getByLabel('Output')).toHaveValue(uuidPattern);
  const first = await page.getByLabel('Output').inputValue();
  await page.getByRole('button', { name: 'Generate UUIDs' }).click();
  await expect(page.getByLabel('Output')).not.toHaveValue(first);
  await page.getByRole('button', { name: 'v4', exact: true }).click();
  await expect(page.getByLabel('Output')).toHaveValue(/^[0-9a-f]{8}-[0-9a-f]{4}-4/);

  await page.goto('/json-formatter/');
  const input = page.getByRole('textbox', { name: 'Input', exact: true });
  await expect(input).toHaveValue('');
  await expect(page.getByLabel('Output')).toHaveValue('');
  await page.getByRole('button', { name: 'Load example' }).click();
  await expect(input).toHaveValue(/"Torin Tools"/);
  await expect(page.getByLabel('Output')).toHaveValue(/\n  "name": "Torin Tools"/);
  // While the example is shown, a paste replaces it whole.
  await input.evaluate((field) => {
    const data = new DataTransfer();
    data.setData('text', '[1,2]');
    field.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  });
  await expect(input).toHaveValue('[1,2]');
  await expect(page.getByLabel('Output')).toHaveValue('[\n  1,\n  2\n]');

  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(input).toHaveValue('');
  expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => key !== 'torin.tools.v1'))).toEqual([]);
});

test('the file dropzone fills the row, opens the picker from anywhere and shows a removable file card', async ({ page, isMobile }) => {
  await page.goto('/base64/');
  await page.getByRole('tab', { name: 'File', exact: true }).click();
  const zone = page.getByRole('button', { name: 'File to convert' });
  const box = (await zone.boundingBox())!;
  const options = (await page.locator('.tool-options').first().boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(150);
  expect(Math.abs(box.width - options.width)).toBeLessThan(2);
  await expect(zone).toContainText('Drag & drop a file here, or click to browse');
  await expect(zone).toContainText('Up to 100 MiB • Files are processed locally in your browser');

  const chooser = page.waitForEvent('filechooser');
  await zone.click({ position: { x: 12, y: 12 } }); // a corner, far from the text
  await (await chooser).setFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  const card = page.getByRole('group', { name: 'File to convert' });
  await expect(card).toContainText('notes.txt');
  await expect(card).toContainText('5 B');
  await page.getByRole('button', { name: 'Remove notes.txt' }).click();
  await expect(zone).toBeVisible();

  if (isMobile) return; // keyboard activation is checked on desktop
  // Enter on the focused zone asks the hidden file input to open its dialog. Headless Chrome does not
  // always raise a file chooser for a key press, so check the request itself.
  await page.evaluate(() => {
    const opened = HTMLInputElement.prototype.click;
    HTMLInputElement.prototype.click = function () {
      if (this.type === 'file') document.body.dataset.pickerOpened = 'true';
      else opened.call(this);
    };
  });
  await zone.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('body')).toHaveAttribute('data-picker-opened', 'true');
});

/** Tops of the fields in each row of `.editors`, keyed by row: every field in one row must start at the same height. */
async function editorRowTops(page: Page) {
  return page.locator('.editors').first().evaluate((grid) => {
    const fields = [...grid.querySelectorAll<HTMLElement>('.mantine-Input-wrapper')];
    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const rows: number[][] = [];
    fields.forEach((field, index) => {
      (rows[Math.floor(index / columns)] ??= []).push(Math.round(field.getBoundingClientRect().top));
    });
    return rows;
  });
}

for (const { path, setup } of [
  { path: '/base64/' },
  { path: '/url-encoder/' },
  { path: '/html-entities/' },
  { path: '/whitespace-remover/' },
  { path: '/text-diff/' },
  { path: '/json-yaml-csv-converter/' },
  { path: '/csr/' },
  { path: '/json-formatter/' },
  { path: '/text-cleaner/' },
  { path: '/text-encoder/' },
  { path: '/find-and-replace/' },
  { path: '/json-diff/' },
  { path: '/csv-to-sql/' },
  { path: '/csv-cleaner/' },
  { path: '/html-playground/' },
  { path: '/jsonpath-tester/' },
  // A precision warning sits in the Output column; it must not move either field.
  { path: '/json-formatter/', setup: (page: Page) => page.getByRole('textbox', { name: 'Input', exact: true }).fill('{"id": 12345678901234567890}') },
  { path: '/jwt/', setup: (page: Page) => page.getByRole('tab', { name: 'Sign' }).click() },
] as { path: string; setup?: (page: Page) => Promise<unknown> }[]) {
  test(`Input and Output fields start level on ${path}${setup ? ' (with content)' : ''}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByText('Loading tool…')).toHaveCount(0);
    if (setup) await setup(page);
    else if (await page.getByRole('button', { name: 'Load example' }).count()) await page.getByRole('button', { name: 'Load example' }).first().click();
    await page.waitForTimeout(300);
    const rows = await editorRowTops(page);
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) expect(Math.max(...row) - Math.min(...row), JSON.stringify(rows)).toBeLessThanOrEqual(1);
  });
}
