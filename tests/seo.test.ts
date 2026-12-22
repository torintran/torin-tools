import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createStaticServer } from '../server/static.ts';
import { categories } from '../src/app/categories.ts';
import { detectRouteMode, pagePath, parsePagePath } from '../src/app/router.ts';
import { escapeHtml, fileForPage, normalizeSiteUrl, renderPage, renderRobots, renderSitemap, seoPages, type Messages } from '../src/app/seo.ts';
import { en } from '../src/i18n/messages/en.ts';
import { vi } from '../src/i18n/messages/vi.ts';

const template = `<!doctype html>
<html lang="en">
<head>
  <link rel="manifest" href="./manifest.webmanifest">
  <title>Torin Tools · Developer utilities</title>
  <script type="module" crossorigin src="./assets/index-x.js"></script>
</head>
<body>
  <div id="root"></div>
</body>
</html>
`;
const tools = [{ id: 'jwt', nameKey: 'jwt.name', groupKey: 'groups.security', descriptionKey: 'jwt.description' }] as const;
const appPages = { tools: { nameKey: 'app.nav.tools', descriptionKey: 'app.nav.toolsDesc' }, about: { nameKey: 'app.nav.about', descriptionKey: 'app.nav.aboutDesc' } } as const;
const pages = seoPages(tools, appPages, [{ id: 'docker', name: 'Docker' }], (id) => 'cheat-sheets/' + id);
const page = (id: string) => pages.find((entry) => entry.page === id)!;

test('web URLs carry the page and the locale; the desktop app keeps #routes', () => {
  assert.equal(detectRouteMode('https:', false), 'path');
  assert.equal(detectRouteMode('http:', true), 'hash');
  assert.equal(detectRouteMode('file:', false), 'hash');
  assert.deepEqual(parsePagePath('/', '/'), { page: 'tools', locale: null });
  assert.deepEqual(parsePagePath('/index.html', '/'), { page: 'tools', locale: null });
  assert.deepEqual(parsePagePath('/jwt/', '/'), { page: 'jwt', locale: null });
  assert.deepEqual(parsePagePath('/vi/', '/'), { page: 'tools', locale: 'vi' });
  assert.deepEqual(parsePagePath('/vi', '/'), { page: 'tools', locale: 'vi' });
  assert.deepEqual(parsePagePath('/vi/cheat-sheets/docker/', '/'), { page: 'cheat-sheets/docker', locale: 'vi' });
  assert.deepEqual(parsePagePath('/apps/tools/jwt', '/apps/tools/'), { page: 'jwt', locale: null });
  assert.equal(parsePagePath('/other/jwt/', '/apps/'), null);
  assert.equal(pagePath('tools', null), '');
  assert.equal(pagePath('tools', 'vi'), 'vi/');
  assert.equal(pagePath('jwt', 'vi'), 'vi/jwt/');
  assert.equal(fileForPage('cheat-sheets/docker', 'en'), 'cheat-sheets/docker/index.html');
});

test('every catalog message used for search pages exists in both languages', () => {
  for (const key of ['seo.local', 'seo.home', 'app.title', 'app.nav.cheatSheets', 'app.nav.cheatSheetsDesc'] as const) {
    assert.ok(en[key] && vi[key], key);
  }
});

test('prerendered pages have their own title, description, H1, language and asset paths', () => {
  const html = renderPage(template, page('jwt'), 'vi', vi as Messages);
  assert.match(html, /<html lang="vi">/);
  assert.match(html, /<title>Giải mã JWT · Torin Tools<\/title>/);
  assert.match(html, /<meta name="description" content="[^"]+chạy hoàn toàn trên trình duyệt/);
  assert.match(html, /<meta name="torin-root" content="\.\.\/\.\.\/">/);
  assert.match(html, /src="\.\.\/\.\.\/assets\/index-x\.js"/);
  assert.match(html, /href="\.\.\/\.\.\/manifest\.webmanifest"/);
  assert.match(html, /<h1>Giải mã JWT<\/h1>/);
  assert.doesNotMatch(html, /canonical/);

  const home = renderPage(template, page('tools'), 'en', en as Messages);
  assert.match(home, /<meta name="torin-root" content="\.\/">/);
  assert.match(home, /src="\.\/assets\/index-x\.js"/);
  assert.equal(escapeHtml(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  assert.throws(() => renderPage('<html></html>', page('jwt'), 'en', en as Messages), /prerender markers/);
});

test('with SITE_URL, pages get canonical and hreflang links and a sitemap lists both languages', () => {
  const site = normalizeSiteUrl('https://tools.example.com/app?x=1#y')!;
  assert.equal(site, 'https://tools.example.com/app/');
  assert.equal(normalizeSiteUrl(''), undefined);
  assert.throws(() => normalizeSiteUrl('ftp://example.com'), /http/);

  const html = renderPage(template, page('jwt'), 'en', en as Messages, site);
  assert.match(html, /<link rel="canonical" href="https:\/\/tools\.example\.com\/app\/jwt\/">/);
  assert.match(html, /hreflang="vi" href="https:\/\/tools\.example\.com\/app\/vi\/jwt\/"/);
  assert.match(html, /hreflang="x-default" href="https:\/\/tools\.example\.com\/app\/jwt\/"/);

  const sitemap = renderSitemap(pages, site);
  assert.equal(sitemap.match(/<url>/g)?.length, pages.length * 2);
  assert.match(sitemap, /<loc>https:\/\/tools\.example\.com\/app\/vi\/cheat-sheets\/docker\/<\/loc>/);
  assert.match(renderRobots(site), /Sitemap: https:\/\/tools\.example\.com\/app\/sitemap\.xml/);
  assert.doesNotMatch(renderRobots(), /Sitemap/);
});

test('the server serves page folders, adds the trailing slash and still refuses query strings', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'torin-pages-'));
  await writeFile(join(directory, 'index.html'), 'home');
  await mkdir(join(directory, 'vi', 'jwt'), { recursive: true });
  await writeFile(join(directory, 'vi', 'jwt', 'index.html'), 'vi jwt');
  await writeFile(join(directory, 'robots.txt'), 'User-agent: *');
  const server = createStaticServer(directory);
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  t.after(async () => {
    server.closeAllConnections();
    await new Promise<void>((done) => server.close(() => done()));
    await rm(directory, { recursive: true, force: true });
  });
  const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;

  assert.equal(await (await fetch(base + '/')).text(), 'home');
  assert.equal(await (await fetch(base + '/vi/jwt/')).text(), 'vi jwt');
  assert.equal((await fetch(base + '/vi/jwt/?x=1')).status, 404);
  const redirect = await fetch(base + '/vi/jwt', { redirect: 'manual' });
  assert.equal(redirect.status, 301);
  assert.equal(redirect.headers.get('location'), '/vi/jwt/');
  assert.equal((await fetch(base + '/robots.txt')).status, 200);
  assert.equal((await fetch(base + '/missing/')).status, 404);
  assert.equal((await fetch(base + '/missing')).status, 404);
  assert.equal((await fetch(base + '/vi/../index.html')).status, 200);
  assert.equal((await fetch(base + '/%2e%2e/etc/passwd')).status, 404);
});

test("a tool's preset pages get their own title and description", () => {
  const withPages = seoPages([{
    id: 'json-yaml-csv-converter', nameKey: 'convert.name', groupKey: 'groups.developer', descriptionKey: 'convert.description',
    pages: [{ id: 'json-to-yaml', nameKey: 'convert.page.jsonToYaml', descriptionKey: 'convert.page.jsonToYaml.description' }],
  }], appPages, [], (id) => id);
  const entry = withPages.find(({ page: id }) => id === 'json-to-yaml')!;
  assert.equal(entry.title(en as Messages), 'JSON to YAML Converter · Torin Tools');
  assert.equal(entry.h1(vi as Messages), 'Chuyển JSON sang YAML');
  assert.ok(entry.description(en as Messages).startsWith('Convert JSON to YAML 1.2 online'));
});

test('category pages link to every tool and preset page, relative to the site root', () => {
  const categoryPages = seoPages([{
    id: 'json-yaml-csv-converter', nameKey: 'convert.name', groupKey: 'groups.developer', descriptionKey: 'convert.description',
    pages: [{ id: 'json-to-yaml', nameKey: 'convert.page.jsonToYaml', descriptionKey: 'convert.page.jsonToYaml.description' }],
  }], appPages, [], (id) => id, categories);
  const developer = renderPage(template, categoryPages.find(({ page: id }) => id === 'developer-tools')!, 'vi', vi as Messages);
  assert.match(developer, /<h1>Công cụ lập trình<\/h1>/);
  assert.match(developer, /<a href="\.\.\/\.\.\/vi\/json-to-yaml\/">Chuyển JSON sang YAML<\/a>/);
  const home = renderPage(template, categoryPages.find(({ page: id }) => id === 'tools')!, 'en', en as Messages);
  assert.match(home, /<a href="\.\/text-tools\/">Text Tools<\/a>/);
});
