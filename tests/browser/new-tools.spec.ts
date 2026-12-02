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
