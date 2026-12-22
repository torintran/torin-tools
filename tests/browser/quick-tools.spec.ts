import { expect, test } from '@playwright/test';

test('a calculator starts empty, works out a result as you type and shows range errors', async ({ page }) => {
  await page.goto('/loan-calculator/');
  await expect(page.getByText('Fill in the fields to see the result.')).toBeVisible();
  await page.getByLabel('Loan amount').fill('100000');
  await page.getByLabel('Annual interest rate').fill('6');
  await page.getByLabel('Term').fill('30');
  await expect(page.locator('.result-value')).toHaveText('599.55');
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(31);
  await page.getByLabel('Term').fill('-1');
  await expect(page.locator('.tool-feedback')).toContainText('Term must be at least');
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(page.getByLabel('Loan amount')).toHaveValue('');
});

test('choosing another mode moves to its page and keeps the text', async ({ page }) => {
  await page.goto('/word-counter/');
  await page.getByRole('textbox', { name: 'Input', exact: true }).fill('one two  three');
  await page.getByRole('combobox', { name: 'Tool', exact: true }).click();
  await page.getByRole('option', { name: 'Character Counter' }).click();
  await expect(page).toHaveURL(/\/character-counter\/$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Character Counter' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Input', exact: true })).toHaveValue('one two  three');
  await expect(page).toHaveTitle('Character Counter · Torin Tools');
});

test('a preset page opens offline in its language, also when never visited', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) => navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }));
    }
  });
  await context.setOffline(true);
  await page.goto('/vi/text-to-hex/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await expect(page.getByRole('heading', { level: 1, name: 'Chuyển văn bản sang hex' })).toBeVisible();
  await page.getByRole('textbox', { name: 'Đầu vào' }).fill('Hi');
  await expect(page.getByLabel('Đầu ra')).toHaveValue('48 69');
});

test('home links to category pages, and search finds preset pages in either language', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('main').getByRole('link', { name: /^View all \d+: Text$/ }).click();
  await expect(page).toHaveURL(/\/text-tools\/$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Text Tools' })).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: 'Sort Lines' }).click();
  await expect(page).toHaveURL(/\/sort-lines\/$/);
  await expect(page.getByRole('region', { name: 'Related tools' }).getByRole('link')).toHaveCount(6);
  await page.goto('/');
  await page.getByRole('searchbox', { name: 'Find a tool' }).fill('tinh tuoi');
  await expect(page.locator('.tool-card-title').first()).toHaveText('Age Calculator');
});

test('generators make a new value on request', async ({ page }) => {
  await page.goto('/nanoid-generator/');
  const output = page.getByLabel('Output');
  await expect(output).toHaveValue(/^[\w-]{21}/);
  const before = await output.inputValue();
  await page.getByRole('button', { name: 'Generate', exact: true }).click();
  await expect(output).not.toHaveValue(before);
});
