import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Every registered tool is checked, so new tools are covered automatically.
const toolIds = readdirSync(fileURLToPath(new URL('../../src/tools/', import.meta.url)), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const pages = ['tools', 'cheat-sheets', 'downloads', 'about', 'calculators', ...toolIds];

for (const route of pages) {
  test(`no WCAG 2 A/AA violations on /${route}`, async ({ page }) => {
    await page.goto(route === 'tools' ? '/' : '/' + route + '/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText('Loading tool…')).toHaveCount(0);
    const results = await new AxeBuilder({ page })
      // Its sandbox allows no scripts, so axe cannot run inside; the content is the user's own.
      .exclude('.playground-frame')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    const summary = results.violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(' ')).join(', ')}`);
    expect(summary).toEqual([]);
  });
}

test('error and warning states stay accessible', async ({ page }) => {
  await page.goto('/jwt/');
  await page.getByLabel('Signed JWT').fill('abc.def');
  await expect(page.getByLabel('Signed JWT')).toHaveAttribute('aria-invalid', 'true');
  await page.goto('/json-formatter/');
  await page.reload();
  await page.getByRole('textbox', { name: 'Input', exact: true }).fill('{"id": 12345678901234567890, "a": 1,}');
  await expect(page.getByRole('button', { name: 'Allow comments & trailing commas' })).toBeVisible();
  const results = await new AxeBuilder({ page }).exclude('.playground-frame').withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(results.violations.map(({ id }) => id)).toEqual([]);
});

test('quick tools stay accessible with a result, a table and an error', async ({ page }) => {
  const check = async () => {
    const results = await new AxeBuilder({ page }).exclude('.playground-frame').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map(({ id, nodes }) => id + ': ' + nodes.map((node) => node.target.join(' ')).join(', '))).toEqual([]);
  };
  for (const path of ['/loan-calculator/', '/json-diff/', '/vi/subnet-splitter/']) {
    await page.goto(path);
    await page.getByRole('button', { name: /^(Load example|Dùng ví dụ|Tải ví dụ|Nạp ví dụ)$/ }).click();
    await expect(page.getByRole('table')).toBeVisible();
    await check();
  }
  for (const path of ['/csv-chart-maker/', '/markdown-preview/', '/pomodoro-timer/', '/keyboard-tester/', '/vi/html-playground/', '/invoice-generator/', '/color-palette-generator/', '/glassmorphism-generator/', '/vi/ean-barcode-generator/']) {
    await page.goto(path);
    await expect(page.locator('.panel')).toBeVisible();
    const example = page.getByRole('button', { name: /^(Load example|Dùng ví dụ|Tải ví dụ|Nạp ví dụ)$/ });
    if (await example.count()) await example.click();
    await check();
  }
  await page.goto('/hex-to-text/');
  await page.getByRole('textbox', { name: 'Input', exact: true }).fill('zz');
  await expect(page.locator('.tool-feedback')).toBeVisible();
  await check();
});
