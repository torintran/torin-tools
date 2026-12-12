import { expect, test, type Page } from '@playwright/test';

/** Each tool keeps what the user made and loads it back from History & data. */

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('torin.history.v1')) localStorage.setItem('torin.history.v1', '{"enabled":true,"asked":true}');
  });
});

async function pasteInto(page: Page, label: string, text: string) {
  await page.getByRole('textbox', { name: label, exact: true }).evaluate((field, value) => {
    const data = new DataTransfer();
    data.setData('text', value);
    field.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, text);
}

/** Reloads the tool (dropping what is on screen), then restores its newest history item. */
async function restoreNewest(page: Page, tool: string, count = 1) {
  // Saving is asynchronous: wait until IndexedDB holds the entries before reloading.
  await expect.poll(() => page.evaluate(async () => !(await indexedDB.databases()).some(({ name }) => name === 'torin') ? 0 : new Promise<number>((resolve) => {
    // Opened only once the app has created it, so this check never creates an empty database.
    const open = indexedDB.open('torin');
    open.onerror = () => resolve(0);
    open.onsuccess = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains('history')) { db.close(); resolve(0); return; }
      const request = db.transaction('history').objectStore('history').count();
      request.onsuccess = () => { db.close(); resolve(request.result); };
      request.onerror = () => { db.close(); resolve(0); };
    };
  }))).toBeGreaterThanOrEqual(count);
  await page.reload();
  await page.getByRole('button', { name: 'Show history for this tool' }).click();
  const panel = page.getByRole('dialog', { name: 'History & data' });
  await expect(panel.getByRole('listitem')).toHaveCount(count);
  await panel.getByRole('button', { name: 'Restore in ' + tool }).first().click();
  await expect(panel).toBeHidden();
}

const idle = (page: Page) => page.waitForTimeout(2500);

test('Password Generator restores the generated passwords and their settings', async ({ page }) => {
  await page.goto('/password-generator/');
  await page.getByRole('spinbutton', { name: /^Length/ }).fill('32');
  await page.getByRole('button', { name: 'Generate passwords' }).click();
  const output = page.getByRole('textbox', { name: 'Output' });
  await expect(output).toHaveValue(/^.{32}$/);
  const saved = await output.inputValue();
  await page.goto('/password-generator/');
  await expect(output).not.toHaveValue(saved);
  await restoreNewest(page, 'Password Generator');
  await expect(output).toHaveValue(saved);
  await expect(page.getByRole('spinbutton', { name: /^Length/ })).toHaveValue('32');
});

test('JWT signing restores on the Sign tab with its key', async ({ page }) => {
  await page.goto('/jwt/');
  await page.getByRole('tab', { name: 'Sign' }).click();
  await page.getByLabel('Shared secret').fill('my-own-signing-secret-of-32-bytes!!');
  await page.getByRole('button', { name: 'Sign JWT' }).click();
  const token = page.getByRole('textbox', { name: 'Encoded token' });
  await expect(token).toHaveValue(/^eyJ/);
  const saved = await token.inputValue();
  await restoreNewest(page, 'JWT Decoder');
  await expect(page.getByRole('tab', { name: 'Sign' })).toHaveAttribute('aria-selected', 'true');
  await expect(token).toHaveValue(saved);
  await expect(page.getByLabel('Shared secret')).toHaveValue('my-own-signing-secret-of-32-bytes!!');
});

test('HMAC keeps the key and input', async ({ page }) => {
  await page.goto('/hash-generator/');
  await page.getByRole('button', { name: 'HMAC', exact: true }).click();
  await page.getByRole('textbox', { name: 'Secret key' }).fill('k3y');
  await page.getByRole('textbox', { name: 'Input', exact: true }).fill('hello');
  await expect(page.getByRole('textbox', { name: 'HMAC-SHA-256', exact: true })).not.toHaveValue('');
  const digest = await page.getByRole('textbox', { name: 'HMAC-SHA-256', exact: true }).inputValue();
  await idle(page);
  await restoreNewest(page, 'Hash Generator (MD5, SHA-256, HMAC)');
  await expect(page.getByRole('textbox', { name: 'Secret key' })).toHaveValue('k3y');
  await expect(page.getByRole('textbox', { name: 'Input', exact: true })).toHaveValue('hello');
  await expect(page.getByRole('textbox', { name: 'HMAC-SHA-256', exact: true })).toHaveValue(digest);
});

test('Regex Tester restores pattern and text; examples are not kept', async ({ page }) => {
  await page.goto('/regex-tester/');
  await idle(page);
  await pasteInto(page, 'Regular expression', '\\d+');
  await pasteInto(page, 'Test string', 'a1 b22 c333');
  await expect(page.getByRole('status').filter({ hasText: '3 matches' })).toBeVisible();
  await idle(page);
  await restoreNewest(page, 'Regex Tester (JavaScript)');
  await expect(page.getByRole('textbox', { name: 'Regular expression' })).toHaveValue('\\d+');
  await expect(page.getByRole('textbox', { name: 'Test string' })).toHaveValue('a1 b22 c333');
});

test('Text Diff restores both texts and the result', async ({ page }) => {
  await page.goto('/text-diff/');
  await pasteInto(page, 'Original text', 'one\ntwo');
  await pasteInto(page, 'Modified text', 'one\nthree');
  await page.getByRole('button', { name: 'Compare texts' }).click();
  await restoreNewest(page, 'Text Diff');
  await expect(page.getByRole('textbox', { name: 'Original text' })).toHaveValue('one\ntwo');
  await expect(page.getByRole('textbox', { name: 'Modified text' })).toHaveValue('one\nthree');
  await expect(page.getByText('1 added')).toBeVisible();
});

test('Base64 restore opens the Text tab from the File tab', async ({ page }) => {
  await page.goto('/base64/');
  await pasteInto(page, 'Input', 'xin chào');
  await idle(page);
  await page.reload();
  await page.getByRole('tab', { name: 'File' }).click();
  await page.getByRole('button', { name: 'Show history for this tool' }).click();
  await page.getByRole('dialog', { name: 'History & data' }).getByRole('button', { name: 'Restore in Base64 Encode / Decode' }).click();
  await expect(page.getByRole('tab', { name: 'Text' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('textbox', { name: 'Input', exact: true })).toHaveValue('xin chào');
});

test('Cron, color and temperature keep only what the user typed', async ({ page }) => {
  for (const [path, label, value, tool] of [
    ['/cron-expression-parser/', 'Cron expression', '0 12 * * 1', 'Cron Expression Parser'],
    ['/color-converter/', 'Color', '#336699', 'Color Converter (HEX, RGB, HSL)'],
    ['/temperature-converter/', 'Temperature', '37', 'Temperature Converter'],
  ] as const) {
    await page.goto(path);
    await idle(page); // the starting value is not kept
    await page.getByRole('textbox', { name: label, exact: true }).fill(value);
    await idle(page);
    await restoreNewest(page, tool);
    await expect(page.getByRole('textbox', { name: label, exact: true })).toHaveValue(value);
  }
});
