import type { Locale } from '../i18n/locales.ts';
import type { MessageKey } from '../i18n/messages/en.ts';
import { HOME_PAGE, pagePath } from './router.ts';

/**
 * Build-time page metadata for search engines. Every page gets its own HTML file with a title, description,
 * H1 and language alternates, because crawlers ignore everything after `#`.
 */
export type Messages = Readonly<Record<MessageKey, string>>;
export type SeoPage = { page: string; title: (m: Messages) => string; description: (m: Messages) => string; h1: (m: Messages) => string; links?: readonly SeoLink[] };
/** Links written into the static HTML of the home and category pages, so crawlers reach every tool without running the app. */
type SeoLink = { page: string; nameKey: MessageKey };

type ToolLike = { id: string; nameKey: MessageKey; groupKey: MessageKey; descriptionKey: MessageKey; pages?: readonly { id: string; nameKey: MessageKey; descriptionKey: MessageKey }[] };
type PageMetaLike = Readonly<Record<string, { nameKey: MessageKey; descriptionKey: MessageKey }>>;
type CategoryLike = { id: string; groupKey: MessageKey; nameKey: MessageKey; descriptionKey: MessageKey };
type SheetLike = { id: string; name: string };

const brand = 'Torin Tools';

export function seoPages(tools: readonly ToolLike[], appPages: PageMetaLike, sheets: readonly SheetLike[], sheetRoute: (id: string) => string, categories: readonly CategoryLike[] = []): SeoPage[] {
  const local = (m: Messages) => m['seo.local'];
  const pages: SeoPage[] = [{
    page: HOME_PAGE,
    title: (m) => m['app.title'],
    description: (m) => m['seo.home'],
    h1: (m) => m['home.title'],
    links: categories.map(({ id, nameKey }) => ({ page: id, nameKey })),
  }];
  for (const { id, groupKey, nameKey, descriptionKey } of categories) {
    pages.push({
      page: id,
      title: (m) => m[nameKey] + ' · ' + brand,
      description: (m) => m[descriptionKey] + ' ' + local(m),
      h1: (m) => m[nameKey],
      links: tools.filter((tool) => tool.groupKey === groupKey)
        .flatMap((tool) => [tool, ...(tool.pages ?? [])].map((item) => ({ page: item.id, nameKey: item.nameKey }))),
    });
  }
  for (const [page, meta] of Object.entries(appPages)) {
    if (page === HOME_PAGE) continue;
    pages.push({
      page,
      title: (m) => m[meta.nameKey] + ' · ' + brand,
      description: (m) => m[meta.descriptionKey],
      h1: (m) => m[meta.nameKey],
    });
  }
  for (const tool of [...tools].sort((a, b) => a.id.localeCompare(b.id))) {
    pages.push({
      page: tool.id,
      title: (m) => m[tool.nameKey] + ' · ' + brand,
      description: (m) => m[tool.descriptionKey] + ' ' + local(m),
      h1: (m) => m[tool.nameKey],
    });
    for (const page of tool.pages ?? []) {
      pages.push({
        page: page.id,
        title: (m) => m[page.nameKey] + ' · ' + brand,
        description: (m) => m[page.descriptionKey] + ' ' + local(m),
        h1: (m) => m[page.nameKey],
      });
    }
  }
  for (const sheet of sheets) {
    pages.push({
      page: sheetRoute(sheet.id),
      title: (m) => sheet.name + ' · ' + m['app.nav.cheatSheets'] + ' · ' + brand,
      description: (m) => m['app.nav.cheatSheetsDesc'],
      h1: (m) => sheet.name + ' · ' + m['app.nav.cheatSheets'],
    });
  }
  return pages;
}

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}

/** `https://example.com/tools/` style origin + base path, or undefined when not set or not HTTP(S). */
export function normalizeSiteUrl(value: string | undefined): string | undefined {
  if (!value?.trim()) return undefined;
  const url = new URL(value.trim());
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('SITE_URL must be an http(s) URL');
  url.search = '';
  url.hash = '';
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url.href;
}

export function fileForPage(page: string, locale: Locale) {
  return pagePath(page, locale === 'vi' ? 'vi' : null) + 'index.html';
}

/** HTML for one page from the built index.html: relative asset paths, metadata and a static H1. */
export function renderPage(template: string, entry: SeoPage, locale: Locale, messages: Messages, siteUrl?: string) {
  const path = pagePath(entry.page, locale === 'vi' ? 'vi' : null);
  const depth = path.split('/').filter(Boolean).length;
  const root = depth ? '../'.repeat(depth) : './';
  const title = escapeHtml(entry.title(messages));
  const description = escapeHtml(entry.description(messages));
  const head = [
    `<meta name="description" content="${description}">`,
    `<meta name="torin-root" content="${root}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${brand}">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:locale" content="${locale === 'vi' ? 'vi_VN' : 'en_US'}">`,
  ];
  if (siteUrl) {
    const en = siteUrl + pagePath(entry.page, null);
    const vi = siteUrl + pagePath(entry.page, 'vi');
    head.push(
      `<link rel="canonical" href="${escapeHtml(locale === 'vi' ? vi : en)}">`,
      `<link rel="alternate" hreflang="en" href="${escapeHtml(en)}">`,
      `<link rel="alternate" hreflang="vi" href="${escapeHtml(vi)}">`,
      `<link rel="alternate" hreflang="x-default" href="${escapeHtml(en)}">`,
      `<meta property="og:url" content="${escapeHtml(locale === 'vi' ? vi : en)}">`,
    );
  }
  const links = entry.links?.length ? '<ul>' + entry.links.map(({ page, nameKey }) =>
    `<li><a href="${root + pagePath(page, locale === 'vi' ? 'vi' : null)}">${escapeHtml(messages[nameKey])}</a></li>`).join('') + '</ul>' : '';
  let html = template
    .replace(/(\s(?:href|src)=")\.\//g, '$1' + root)
    .replace(/<html lang="[^"]*">/, `<html lang="${locale}">`)
    .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>\n  ${head.join('\n  ')}`)
    .replace('<div id="root"></div>',
      `<div id="root"><div class="prerender"><h1>${escapeHtml(entry.h1(messages))}</h1><p>${description}</p>${links}</div></div>`);
  if (!html.includes('name="torin-root"') || !html.includes('class="prerender"')) {
    throw new Error('index.html template changed: prerender markers not found');
  }
  html = html.replace(/\n{3,}/g, '\n\n');
  return html;
}

export function renderSitemap(pages: readonly SeoPage[], siteUrl: string) {
  const urls = pages.flatMap(({ page }) => {
    const en = siteUrl + pagePath(page, null);
    const vi = siteUrl + pagePath(page, 'vi');
    const alternates = `\n    <xhtml:link rel="alternate" hreflang="en" href="${escapeHtml(en)}"/>` +
      `\n    <xhtml:link rel="alternate" hreflang="vi" href="${escapeHtml(vi)}"/>` +
      `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeHtml(en)}"/>`;
    return [en, vi].map((loc) => `  <url>\n    <loc>${escapeHtml(loc)}</loc>${alternates}\n  </url>`);
  });
  return '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    urls.join('\n') + '\n</urlset>\n';
}

export function renderRobots(siteUrl?: string) {
  return 'User-agent: *\nAllow: /\n' + (siteUrl ? `Sitemap: ${siteUrl}sitemap.xml\n` : '');
}
