import { expect, test, type Page } from '@playwright/test';
import { savedEntries } from './history-helpers.ts';

const enableHistory = (page: Page) => page.addInitScript(() => {
  if (!localStorage.getItem('torin.history.v1')) localStorage.setItem('torin.history.v1', '{"enabled":true,"asked":true}');
});

async function pasteInto(page: Page, label: string, text: string) {
  await page.getByRole('textbox', { name: label, exact: true }).evaluate((field, value) => {
    const data = new DataTransfer();
    data.setData('text', value);
    field.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  }, text);
}

const drawer = (page: Page) => page.getByRole('dialog', { name: 'History & data' });

test('first visit asks once before keeping any history', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
  await page.goto('/uuid/');
  const dialog = page.getByRole('dialog', { name: 'Save your history on this device?' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('never sent to a server');
  expect(await page.evaluate(() => localStorage.getItem('torin.history.v1'))).toBeNull();
  await dialog.getByRole('button', { name: 'Enable history' }).click();
  await expect(dialog).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('torin.history.v1'))).toBe('{"enabled":true,"asked":true}');
  await expect(page.getByRole('note')).toContainText('history is kept only in this browser');
  await page.reload();
  await page.waitForTimeout(1200);
  await expect(dialog).toBeHidden();
});

test('with history off nothing is written to IndexedDB', async ({ page }) => {
  await page.goto('/json-formatter/');
  await pasteInto(page, 'Input', '{"a":1}');
  await page.getByRole('button', { name: 'Copy output' }).click();
  await page.waitForTimeout(2500);
  await page.goto('/uuid/');
  await page.getByRole('button', { name: 'Generate UUIDs' }).click();
  const databases = await page.evaluate(async () => (await indexedDB.databases()).map(({ name }) => name));
  expect(databases).not.toContain('torin');
});

test('history keeps generated and converted results, restores, filters, deletes and clears all', async ({ page, context, baseURL }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await enableHistory(page);
  const external: string[] = [];
  const origin = new URL(baseURL!).origin;
  page.on('request', (request) => { if (!request.url().startsWith(origin)) external.push(request.url()); });

  await page.goto('/uuid/');
  const arrival = await page.getByLabel('Output').inputValue();
  await page.getByRole('button', { name: 'Generate UUIDs' }).click();
  await expect(page.getByLabel('Output')).not.toHaveValue(arrival);
  const generated = await page.getByLabel('Output').inputValue();
  await savedEntries(page, 1);

  await page.goto('/json-formatter/');
  await pasteInto(page, 'Input', '{"city":"Huế","n":2}');
  await expect(page.getByLabel('Output')).toHaveValue(/"city": "Huế"/);
  await savedEntries(page, 2); // idle save after typing pauses

  await page.getByRole('button', { name: 'Show history for this tool' }).click();
  const panel = drawer(page);
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('switch', { name: 'Auto-save history on this device' })).toBeChecked();
  await expect(panel.getByText(/^2 items · /)).toBeVisible();
  await expect(panel.getByRole('listitem')).toHaveCount(1); // filtered to JSON Formatter
  await expect(panel.getByRole('listitem')).toContainText('"city":"Huế"');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await page.getByRole('button', { name: 'History & data' }).first().click();
  await expect(panel.getByRole('listitem')).toHaveCount(2);
  await panel.getByRole('searchbox', { name: 'Search history' }).fill(generated.slice(-12));
  await expect(panel.getByRole('listitem')).toHaveCount(1);
  await expect(panel.getByRole('listitem')).toContainText('UUID Generator');
  await expect(panel.getByRole('listitem')).not.toContainText(arrival);
  await panel.getByRole('button', { name: 'Copy output' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(generated);

  // Restore moves to the tool and loads the saved value.
  await panel.getByRole('button', { name: 'Restore in UUID Generator' }).click();
  await expect(page).toHaveURL(/\/uuid\//);
  await expect(page.getByLabel('Output')).toHaveValue(generated);

  // Delete one item, then clear everything.
  await page.getByRole('button', { name: 'History & data' }).first().click();
  await expect(panel.getByRole('listitem')).toHaveCount(2);
  await panel.getByRole('button', { name: 'Delete this UUID Generator item' }).click();
  await expect(panel.getByRole('listitem')).toHaveCount(1);
  await panel.getByRole('button', { name: 'Clear all local data' }).click();
  await expect(panel).toContainText('Your language choice stays');
  await panel.getByRole('button', { name: 'Delete everything' }).click();
  await page.waitForLoadState('load');
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).filter((key) => key !== 'torin.history.v1'))).toEqual([]);
  expect(external).toEqual([]);
});
