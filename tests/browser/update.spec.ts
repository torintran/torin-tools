import { expect, test, type Page } from '@playwright/test';
import { spawn } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { savedEntries } from './history-helpers.ts';

/**
 * A deploy while a tab is open: the tab offers a reload, saves pending history, then runs the new version.
 * Each test runs its own server on a copy of dist/ and changes sw.js and version.json in it, as a deploy
 * does (Playwright routing does not see the browser's service worker update checks).
 */

let site: { url: string; dist: string; close: () => Promise<void> };

test.beforeEach(async () => {
  const root = await mkdtemp(join(tmpdir(), 'torin-update-'));
  const dist = join(root, 'dist');
  await cp('dist', dist, { recursive: true });
  const server = spawn(process.execPath, [
    '--import', pathToFileURL(resolve('node_modules/tsx/dist/loader.mjs')).href, resolve('server/server.ts'),
  ], { cwd: root, env: { ...process.env, PORT: '0', LISTEN_HOST: '127.0.0.1', POSTMAN_GATEWAY_ENABLED: '0' }, stdio: ['ignore', 'pipe', 'inherit'] });
  const port = await new Promise<string>((done, fail) => {
    server.once('exit', (code) => fail(new Error('Test server exited with code ' + code)));
    server.stdout.on('data', (chunk) => {
      const found = /listening on port (\d+)/.exec(String(chunk))?.[1];
      if (found) done(found);
    });
  });
  site = {
    url: 'http://127.0.0.1:' + port,
    dist,
    close: async () => {
      server.kill();
      await rm(root, { recursive: true, force: true });
    },
  };
});

test.afterEach(async () => { await site.close(); });

async function controlled(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) => navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }));
    }
  });
}

/** Writes the next version's sw.js (a new cache name) and version.json, as the next deploy does. */
async function deployNextVersion() {
  const sw = join(site.dist, 'sw.js');
  await writeFile(sw, (await readFile(sw, 'utf8')).replace(/torin-static-[0-9a-f]{16}/, 'torin-static-next-deploy'));
  await writeFile(join(site.dist, 'version.json'), JSON.stringify({ version: '9.9.9' }) + '\n');
}

function newWorkerWaiting(page: Page) {
  return page.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration())?.waiting));
}

async function checkForUpdate(page: Page) {
  // What the app does whenever the tab becomes visible again.
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
}

test('a new deploy is offered, never applied by itself, and saves typing before reloading', async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('torin.history.v1')) localStorage.setItem('torin.history.v1', '{"enabled":true,"asked":true}');
  });
  await page.goto(site.url + '/base64/');
  await controlled(page);
  // The first install is not an update.
  await expect(page.getByText(/is ready\. Reload/)).toHaveCount(0);

  await deployNextVersion();
  await checkForUpdate(page);
  const notice = page.getByRole('status').filter({ hasText: 'Torin Tools 9.9.9 is ready' });
  await expect(notice).toBeVisible();
  // Still the old version until the user chooses: the new worker waits.
  expect(await newWorkerWaiting(page)).toBe(true);

  // Typed a moment ago: the idle save (2 s) has not run yet when Reload is pressed.
  await page.getByRole('textbox', { name: 'Input', exact: true }).fill('saved before reload');
  const reloaded = page.waitForEvent('load');
  await notice.getByRole('button', { name: 'Reload' }).click();
  await reloaded;
  await controlled(page);
  expect(await page.evaluate(() => caches.keys())).toEqual(['torin-static-next-deploy']);
  await expect(page.getByText(/is ready\. Reload/)).toHaveCount(0);
  await savedEntries(page, 1);
});

test('Later hides the notice and keeps the current version', async ({ page }) => {
  await page.goto(site.url + '/');
  await controlled(page);
  await deployNextVersion();
  await checkForUpdate(page);
  const notice = page.getByRole('status').filter({ hasText: 'is ready' });
  await expect(notice).toBeVisible();
  await notice.getByRole('button', { name: 'Later' }).click();
  await expect(notice).toBeHidden();
  expect(await newWorkerWaiting(page)).toBe(true);
});
