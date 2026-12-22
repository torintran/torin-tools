import { createHash } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../dist/', import.meta.url);
const { version: appVersion } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
await writeFile(new URL('version.json', root), JSON.stringify({ version: appVersion }) + '\n');
await copyFile(new URL('../node_modules/jose/LICENSE.md', import.meta.url), new URL('JOSE-LICENSE.txt', root));
await copyFile(new URL('../node_modules/@peculiar/x509/LICENSE', import.meta.url), new URL('PECULIAR-X509-LICENSE.txt', root));
await copyFile(new URL('../node_modules/reflect-metadata/LICENSE', import.meta.url), new URL('REFLECT-METADATA-LICENSE.txt', root));
await copyFile(new URL('../node_modules/oui-data/LICENSE', import.meta.url), new URL('OUI-DATA-LICENSE.txt', root));
await copyFile(new URL('../node_modules/diff/LICENSE', import.meta.url), new URL('JSDIFF-LICENSE.txt', root));
await copyFile(new URL('../node_modules/node-forge/LICENSE', import.meta.url), new URL('NODE-FORGE-LICENSE.txt', root));
await copyFile(new URL('../node_modules/@mantine/core/LICENSE', import.meta.url), new URL('MANTINE-LICENSE.txt', root));
await copyFile(new URL('../node_modules/lucide-react/LICENSE', import.meta.url), new URL('LUCIDE-LICENSE.txt', root));
await copyFile(new URL('../node_modules/@fontsource/be-vietnam-pro/LICENSE', import.meta.url), new URL('BE-VIETNAM-PRO-LICENSE.txt', root));
await copyFile(new URL('../node_modules/@noble/hashes/LICENSE', import.meta.url), new URL('NOBLE-HASHES-LICENSE.txt', root));
await copyFile(new URL('../node_modules/croner/LICENSE', import.meta.url), new URL('CRONER-LICENSE.txt', root));
await copyFile(new URL('../node_modules/cronstrue/LICENSE', import.meta.url), new URL('CRONSTRUE-LICENSE.txt', root));
await copyFile(new URL('../node_modules/yaml/LICENSE', import.meta.url), new URL('YAML-LICENSE.txt', root));
await copyFile(new URL('../node_modules/papaparse/LICENSE', import.meta.url), new URL('PAPAPARSE-LICENSE.txt', root));
await copyFile(new URL('../node_modules/sql-formatter/LICENSE', import.meta.url), new URL('SQL-FORMATTER-LICENSE.txt', root));
await copyFile(new URL('../node_modules/entities/LICENSE', import.meta.url), new URL('ENTITIES-LICENSE.txt', root));
await copyFile(new URL('../node_modules/uqr/LICENSE', import.meta.url), new URL('UQR-LICENSE.txt', root));
await copyFile(new URL('../node_modules/js-beautify/LICENSE', import.meta.url), new URL('JS-BEAUTIFY-LICENSE.txt', root));
await copyFile(new URL('../node_modules/marked/LICENSE', import.meta.url), new URL('MARKED-LICENSE.txt', root));
await copyFile(new URL('../node_modules/turndown/LICENSE', import.meta.url), new URL('TURNDOWN-LICENSE.txt', root));
await copyFile(new URL('../node_modules/@scure/bip39/LICENSE', import.meta.url), new URL('SCURE-BIP39-LICENSE.txt', root));
await copyFile(new URL('../node_modules/fflate/LICENSE', import.meta.url), new URL('FFLATE-LICENSE.txt', root));
await copyFile(new URL('../node_modules/gifenc/LICENSE.md', import.meta.url), new URL('GIFENC-LICENSE.txt', root));
await copyFile(new URL('../node_modules/jsqr/LICENSE', import.meta.url), new URL('JSQR-LICENSE.txt', root));
await copyFile(new URL('../node_modules/@cantoo/pdf-lib/LICENSE.md', import.meta.url), new URL('PDF-LIB-LICENSE.txt', root));
await copyFile(new URL('../node_modules/pdfjs-dist/LICENSE', import.meta.url), new URL('PDFJS-LICENSE.txt', root));
await copyFile(new URL('../node_modules/mammoth/LICENSE', import.meta.url), new URL('MAMMOTH-LICENSE.txt', root));
await copyFile(new URL('../node_modules/mediabunny/LICENSE', import.meta.url), new URL('MEDIABUNNY-LICENSE.txt', root));
// brotli ships no licence file: MIT per its package.json, with a decoder by Google under Apache 2.0 (full text taken from pdf.js).
await writeFile(new URL('BROTLI-LICENSE.txt', root), `brotli.js, https://github.com/devongovett/brotli.js
MIT License. Copyright (c) Devon Govett

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

The decoder: Copyright 2013 Google Inc. Apache License 2.0:

` + await readFile(new URL('../node_modules/pdfjs-dist/LICENSE', import.meta.url), 'utf8'));
// omggif has its licence in the source file header, so that is what is copied.
await writeFile(new URL('OMGGIF-LICENSE.txt', root), (await readFile(new URL('../node_modules/omggif/omggif.js', import.meta.url), 'utf8')).match(/^(\/\/.*\r?\n)+/)[0]);
// What pdf.js reads only for some files: character maps, the standard fonts and image decoders without WebAssembly (the CSP blocks it).
const pdfjs = new URL('../node_modules/pdfjs-dist/', import.meta.url), pdfData = [];
for (const [from, to, wanted] of [['cmaps', 'cmaps', /\.bcmap$|^LICENSE/], ['standard_fonts', 'fonts', /\.(pfb|ttf)$|^LICENSE/], ['wasm', 'wasm', /_nowasm_fallback\.js$|^LICENSE_(PDFJS_)?(JBIG2|OPENJPEG)$/]]) {
  await mkdir(new URL(`pdfjs/${to}/`, root), { recursive: true });
  for (const file of (await readdir(new URL(from + '/', pdfjs))).filter((name) => wanted.test(name)).sort()) {
    const target = `pdfjs/${to}/` + (file.startsWith('LICENSE') ? file + '.txt' : file);
    await copyFile(new URL(`${from}/${file}`, pdfjs), new URL(target, root));
    if (!target.endsWith('.txt')) pdfData.push(target);
  }
}
// Fonts are precached as .woff2 only: every supported browser picks it over the .woff fallback in the @font-face rule.
const assets = (await readdir(new URL('assets/', root))).filter((file) => /\.(js|css|woff2)$/.test(file)).sort();
// Big files that few visitors need are cached the first time they are used.
const lookupAssets = [...assets.filter((file) => /^(oui-data|document|render|pdf\.worker\.min|mammoth\.browser|mediabunny|lamejs|decompress)-.*\.js$/.test(file)).map((file) => 'assets/' + file), ...pdfData];
const files = [
  'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  'Torin_Favicon.svg', 'Torin_Favicon_Round.svg', 'Torin_Logo_Ngang.svg', 'Torin_Logo_Ngang_Nen_Toi.svg',
  ...assets.map((file) => 'assets/' + file).filter((file) => !lookupAssets.includes(file)),
];
// Prerendered pages (scripts/prerender.ts) by directory URL: `jwt/`, `vi/cheat-sheets/docker/`. There are hundreds and they
// differ only in what crawlers read, so they are not precached: the worker makes each one from the cached index.html.
const pageFiles = (await readdir(root, { recursive: true }))
  .map((file) => file.split('\\').join('/'))
  .filter((file) => file.endsWith('/index.html'))
  .sort();
const pages = pageFiles.map((file) => file.slice(0, -'index.html'.length));
const hash = createHash('sha256');
for (const file of [...files, ...pageFiles, ...lookupAssets]) hash.update(await readFile(new URL(file, root)));
const version = 'torin-static-' + hash.digest('hex').slice(0, 16);

await writeFile(new URL('sw.js', root), `
const version = ${JSON.stringify(version)};
const files = new Set(${JSON.stringify(files)}.map((file) => new URL(file, self.registration.scope).href));
const lookupAssets = new Set(${JSON.stringify(lookupAssets)}.map((file) => new URL(file, self.registration.scope).href));
const pages = new Set(${JSON.stringify(pages)}.map((page) => new URL(page, self.registration.scope).href));
const home = new URL('.', self.registration.scope).href;
const index = new URL('index.html', home).href;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(version).then((cache) => cache.addAll([...files].map((file) =>
    new Request(file, { credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' })))));
});
// The page asks for this only when the user picks Reload on the "new version" notice (src/app/sw-update.ts).
self.addEventListener('message', (event) => {
  if (event.data?.type === 'skip-waiting') void self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then(async (keys) => {
    await Promise.all(keys.filter((key) => key.startsWith('torin-static-') && key !== version).map((key) => caches.delete(key)));
    await self.clients.claim();
  }));
});
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || request.headers.has('x-api-key')) return;
  const target = new URL(request.url);
  target.hash = '';
  if (request.mode === 'navigate' && pages.has(target.href + '/')) {
    event.respondWith(Response.redirect(target.href + '/', 301));
    return;
  }
  const pageUrl = target.href === index ? home : target.href.endsWith('/index.html') ? target.href.slice(0, -10) : target.href;
  const page = request.mode === 'navigate' && (pageUrl === home || pages.has(pageUrl));
  if (lookupAssets.has(target.href)) {
    event.respondWith(caches.open(version).then(async (cache) => {
      const cached = await cache.match(target.href);
      if (cached) return cached;
      const response = await fetch(target.href, { credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' });
      if (response.ok) await cache.put(target.href, response.clone());
      return response;
    }));
    return;
  }
  if (page && pageUrl !== home) {
    event.respondWith(caches.open(version).then(async (cache) => {
      const shell = await cache.match(index);
      return shell ? pageFromShell(shell, pageUrl) : fetch(request);
    }));
    return;
  }
  if (!page && !files.has(target.href)) return;
  event.respondWith(caches.open(version).then(async (cache) => (await cache.match(page ? index : request)) || fetch(request)));
});
// index.html with the paths, language and root of another page; the app sets the title and content when it starts.
async function pageFromShell(shell, pageUrl) {
  const path = pageUrl.slice(home.length);
  const root = '../'.repeat(path.split('/').filter(Boolean).length);
  const html = (await shell.text())
    .replace(/(\\s(?:href|src)=")\\.\\//g, '$1' + root)
    .replace('<meta name="torin-root" content="./">', '<meta name="torin-root" content="' + root + '">')
    .replace(/<html lang="[^"]*">/, '<html lang="' + (path.startsWith('vi/') ? 'vi' : 'en') + '">')
    .replace(/<div class="prerender">[\\s\\S]*?<\\/div>/, '');
  const headers = new Headers(shell.headers);
  headers.delete('content-length');
  headers.delete('content-encoding');
  return new Response(html, { headers });
}
`);
