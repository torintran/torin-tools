// Writes one HTML file per page and locale into dist/ (after `vite build`), plus robots.txt and, when
// SITE_URL is set, sitemap.xml with canonical and hreflang links. Usage: SITE_URL=https://example.com/ tsx scripts/prerender.ts
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cheatSheetRoute, cheatSheets } from '../src/cheat-sheets/index.ts';
import { categories } from '../src/app/categories.ts';
import { appPageMeta } from '../src/app/page-meta.ts';
import { fileForPage, normalizeSiteUrl, renderPage, renderRobots, renderSitemap, seoPages } from '../src/app/seo.ts';
import type { ToolDefinition } from '../src/app/tool.ts';
import { en } from '../src/i18n/messages/en.ts';
import { vi } from '../src/i18n/messages/vi.ts';

const dist = new URL('../dist/', import.meta.url);
const toolsDir = new URL('../src/tools/', import.meta.url);
const siteUrl = normalizeSiteUrl(process.env.SITE_URL);

const tools: ToolDefinition[] = [];
for (const entry of await readdir(toolsDir, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const module = await import(new URL(entry.name + '/tool.ts', toolsDir).href) as { default: ToolDefinition };
  tools.push(module.default);
}

const template = await readFile(new URL('index.html', dist), 'utf8');
const pages = seoPages(tools, appPageMeta, cheatSheets, cheatSheetRoute, categories);
const messages = { en, vi } as const;
let count = 0;
for (const page of pages) {
  for (const locale of ['en', 'vi'] as const) {
    const file = new URL(fileForPage(page.page, locale), dist);
    await mkdir(dirname(fileURLToPath(file)), { recursive: true });
    await writeFile(file, renderPage(template, page, locale, messages[locale], siteUrl));
    count++;
  }
}
await writeFile(new URL('robots.txt', dist), renderRobots(siteUrl));
if (siteUrl) await writeFile(new URL('sitemap.xml', dist), renderSitemap(pages, siteUrl));
console.log(`Prerendered ${count} pages` + (siteUrl ? ` and sitemap.xml for ${siteUrl}` : ' (set SITE_URL for canonical links and sitemap.xml)'));
