import { expect, test } from '@playwright/test';

test('each tool has its own crawlable page with title, description and H1 in both languages', async ({ request }) => {
  const en = await request.get('/json-formatter/');
  expect(en.status()).toBe(200);
  const html = await en.text();
  expect(html).toContain('<html lang="en">');
  expect(html).toContain('<title>JSON Formatter · Torin Tools</title>');
  expect(html).toMatch(/<meta name="description" content="[^"]*runs entirely in your browser/);
  expect(html).toContain('<h1>JSON Formatter</h1>');
  expect(html).toContain('src="../assets/');

  const vi = await (await request.get('/vi/json-formatter/')).text();
  expect(vi).toContain('<html lang="vi">');
  expect(vi).toContain('<title>Định dạng JSON · Torin Tools</title>');
  expect(vi).toContain('src="../../assets/');

  expect((await request.get('/robots.txt')).status()).toBe(200);
  expect((await request.get('/not-a-tool/')).status()).toBe(404);
});

test('a page URL without the trailing slash redirects', async ({ request }) => {
  const response = await request.get('/uuid', { maxRedirects: 0 });
  expect(response.status()).toBe(301);
  expect(response.headers().location).toBe('/uuid/');
});

test('old #tool links open the same tool and options at the new URL', async ({ page }) => {
  await page.goto('/#uuid?version=v4&count=3');
  await expect(page).toHaveURL(/\/uuid\/#version=v4&count=3$/);
  await expect(page.getByRole('heading', { level: 1, name: 'UUID Generator' })).toBeVisible();
  await expect(page.getByRole('spinbutton', { name: 'Quantity (1–100)' })).toHaveValue('3');
});

test('links navigate inside the app, Back returns, and the language lives in the URL', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => { (window as unknown as { marker: boolean }).marker = true; });
  await page.getByRole('link', { name: /JWT Decoder/ }).first().click();
  await expect(page).toHaveURL(/\/jwt\/$/);
  await expect(page.getByRole('heading', { level: 1, name: 'JWT Decoder' })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { marker?: boolean }).marker)).toBe(true);
  await expect(page).toHaveTitle('JWT Decoder · Torin Tools');

  await page.getByRole('button', { name: 'VI', exact: true }).first().click();
  await expect(page).toHaveURL(/\/vi\/jwt\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await page.getByRole('link', { name: 'Tất cả công cụ', exact: true }).first().click();
  await expect(page).toHaveURL(/\/vi\/$/);

  await page.goBack();
  await expect(page).toHaveURL(/\/vi\/jwt\/$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Giải mã JWT' })).toBeVisible();
});

test('a visitor who chose Vietnamese lands on the Vietnamese URL', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('torin.locale.v1', 'vi'));
  await page.goto('/base64/');
  await expect(page).toHaveURL(/\/vi\/base64\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
});
