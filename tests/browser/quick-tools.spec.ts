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

test('text locked with a password opens again with it only', async ({ page }) => {
  await page.goto('/encrypt-text/');
  await page.getByLabel('Password', { exact: true }).fill('tea and milk');
  await page.getByRole('textbox', { name: 'Input', exact: true }).fill('Secret');
  await expect(page.getByLabel('Output')).toHaveValue(/^VFQx/);
  const sealed = await page.getByLabel('Output').inputValue();
  await page.getByRole('combobox', { name: 'Tool', exact: true }).click();
  await page.getByRole('option', { name: 'Decrypt Text' }).click();
  await page.getByRole('textbox', { name: 'Encrypted text' }).fill(sealed);
  await expect(page.getByLabel('Output')).toHaveValue('Secret');
  await page.getByLabel('Password', { exact: true }).fill('wrong');
  await expect(page.locator('.tool-feedback')).toContainText('Wrong password');
});

test('a slow regular expression is stopped and the page stays usable', async ({ page }) => {
  await page.goto('/regex-extractor/');
  await page.getByLabel('Regular expression').fill('(a+)+$');
  await page.getByRole('textbox', { name: 'Input', exact: true }).fill('a'.repeat(40) + '!');
  await expect(page.locator('.tool-feedback')).toContainText('more than 2 seconds', { timeout: 10_000 });
  await page.getByLabel('Regular expression').fill('a!');
  await expect(page.getByLabel('Output')).toHaveValue('a!');
});

test('Markdown preview shows formatting and never runs HTML from the text', async ({ page }) => {
  await page.goto('/markdown-preview/');
  await page.getByRole('textbox', { name: 'Markdown' }).fill('# Hi\n\n<img src=x onerror="document.title=1"> [ok](https://example.com) [bad](javascript:alert(1))');
  const preview = page.getByRole('region', { name: 'Preview' });
  await expect(preview.getByRole('heading', { name: 'Hi' })).toBeVisible();
  await expect(preview.getByRole('link')).toHaveCount(1);
  await expect(preview.locator('img')).toHaveCount(0);
});

test('a chart downloads as SVG and PNG', async ({ page }) => {
  await page.goto('/csv-chart-maker/');
  await page.getByRole('button', { name: 'Load example' }).click();
  for (const [button, name] of [['Download SVG', /\.svg$/], ['Download PNG', /\.png$/]] as const) {
    const waiting = page.waitForEvent('download');
    await page.getByRole('button', { name: button }).click();
    expect((await waiting).suggestedFilename()).toMatch(name);
  }
});

test('timers count, and a countdown announces its end', async ({ page }) => {
  await page.clock.install();
  await page.goto('/countdown-timer/');
  await page.getByLabel('Minutes').fill('0');
  await page.getByLabel('Seconds').fill('5');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.clock.runFor(2_000);
  await expect(page.getByRole('timer')).toHaveText('00:03');
  await expect(page).toHaveTitle(/^00:03/);
  await page.clock.runFor(4_000);
  await expect(page.getByText('Time is up')).toBeVisible();
  await expect(page).toHaveTitle(/^Countdown Timer/);
  await page.goto('/stopwatch/');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.clock.runFor(1_500);
  await page.getByRole('button', { name: 'Lap', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Laps' }).getByRole('row')).toHaveCount(2);
});

test('keyboard tester records keys and lets keyboard users leave', async ({ page }) => {
  await page.goto('/keyboard-tester/');
  const area = page.getByRole('application');
  await area.focus();
  await page.keyboard.down('a');
  await page.keyboard.press('Tab');
  await expect(area).toBeFocused();
  await page.keyboard.up('a');
  await expect(page.locator('[data-code=KeyA]')).toHaveClass(/is-tested/);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  await expect(area).not.toBeFocused();
});

test('HTML playground applies CSS and style attributes but runs no script', async ({ page }) => {
  await page.goto('/html-playground/');
  await page.getByRole('textbox', { name: 'HTML' }).fill('<p style="color: rgb(1, 2, 3)">Hi</p><script>document.body.textContent = "ran"</script><b onclick="this.remove()">stay</b>');
  await page.getByRole('textbox', { name: 'CSS' }).fill('p { margin-left: 33px }');
  const frame = page.frameLocator('iframe');
  await expect(frame.locator('p')).toHaveCSS('margin-left', '33px');
  await expect(frame.locator('p')).toHaveCSS('color', 'rgb(1, 2, 3)');
  await frame.locator('b').click();
  await expect(frame.locator('b')).toHaveText('stay');
});

test('an invoice adds up and prints only the document', async ({ page }) => {
  await page.goto('/invoice-generator/');
  const row = page.locator('.invoice-item').first();
  await row.getByLabel('Description').fill('Design');
  await row.getByLabel('Quantity').fill('3');
  await row.getByLabel('Price').fill('0.1');
  await page.getByLabel('Tax').fill('10');
  const paper = page.getByRole('article', { name: 'Preview' });
  await expect(paper.locator('.is-total dd')).toHaveText('$0.33');
  await page.emulateMedia({ media: 'print' });
  await expect(paper).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeHidden();
  await expect(row).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await row.getByLabel('Price').fill('abc');
  await expect(page.locator('.tool-feedback')).toContainText('Price');
  await expect(page.getByRole('button', { name: 'Print or save as PDF' })).toBeDisabled();
});

test('design tools update the preview from a slider', async ({ page }) => {
  await page.goto('/border-radius-generator/');
  await page.getByLabel(/^Top left/).fill('100');
  await expect(page.locator('.css-preview-sample')).toHaveCSS('border-top-left-radius', '100px');
  await expect(page.getByLabel('Output')).toHaveValue(/^border-radius: 100px/);
});
