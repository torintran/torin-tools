import { isTauri } from '@tauri-apps/api/core';
import type { Locale } from '../i18n/locales.ts';

/**
 * Two URL styles share one route model:
 * - `path` (web over HTTP/HTTPS): `/<page>/#<options>` and `/vi/<page>/#<options>`. Every page has its own
 *   prerendered HTML, so search engines can index each tool. Options stay in the fragment, which browsers
 *   never send to the server.
 * - `hash` (Tauri, file://): `#<page>?<options>`, as before. These hosts have no per-page files.
 * Old `#<page>` links still work on the web: they are rewritten to the path URL at startup.
 * Only page IDs and allow-listed tool options go in the URL; never tool input or output.
 */
export type RouteMode = 'path' | 'hash';
export type Route = { page: string; query: string; locale: Locale | null };

export const HOME_PAGE = 'tools';
export const ROUTE_EVENT = 'torin:route';

export function detectRouteMode(protocol: string, tauri: boolean): RouteMode {
  return !tauri && (protocol === 'http:' || protocol === 'https:') ? 'path' : 'hash';
}

export function splitRoute(hash: string): { route: string; query: string } {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  const index = raw.indexOf('?');
  return index < 0 ? { route: raw, query: '' } : { route: raw.slice(0, index), query: raw.slice(index + 1) };
}

/** Page and locale from a pathname under `rootPath` (which ends with `/`). Null when outside the app. */
export function parsePagePath(pathname: string, rootPath: string): { page: string; locale: Locale | null } | null {
  if (!pathname.startsWith(rootPath) && pathname + '/' !== rootPath) return null;
  let rest = pathname.slice(rootPath.length).replace(/(^|\/)index\.html$/, '');
  let locale: Locale | null = null;
  if (rest === 'vi' || rest.startsWith('vi/')) {
    locale = 'vi';
    rest = rest.slice(3);
  }
  rest = rest.replace(/\/+$/, '');
  return { page: rest || HOME_PAGE, locale };
}

/** Path of a page relative to the app root: `''`, `jwt/`, `vi/`, `vi/cheat-sheets/docker/`. */
export function pagePath(page: string, locale: Locale | null): string {
  return (locale === 'vi' ? 'vi/' : '') + (page === HOME_PAGE ? '' : page + '/');
}

const browser = typeof window !== 'undefined' && typeof location !== 'undefined';

export const routeMode: RouteMode = browser ? detectRouteMode(location.protocol, isTauri()) : 'hash';

/**
 * App root, fixed at startup so it stays right after client-side navigation. Prerendered pages name it
 * in `<meta name="torin-root">` (for example `../../` under `/vi/jwt/`); the Vite dev server serves `/`.
 */
export const appRoot: URL = browser ? rootFromDocument() : new URL('http://localhost/');

function rootFromDocument() {
  if (import.meta.env?.DEV) return new URL('/', location.href);
  const meta = document.querySelector('meta[name="torin-root"]')?.getAttribute('content') ?? './';
  return new URL(meta, location.href);
}

/** URL of a file shipped next to index.html (logo, sw.js, downloads.json). */
export function assetUrl(file: string) {
  return new URL(file, appRoot).href;
}

export function currentRoute(): Route {
  if (routeMode === 'hash') {
    const { route, query } = splitRoute(location.hash);
    return { page: route || HOME_PAGE, query, locale: null };
  }
  const parsed = parsePagePath(location.pathname, appRoot.pathname) ?? { page: HOME_PAGE, locale: null };
  return { ...parsed, query: location.hash.slice(1) };
}

export function routeHref(page: string, locale: Locale, query = ''): string {
  if (routeMode === 'hash') return '#' + page + (query ? '?' + query : '');
  return appRoot.pathname + pagePath(page, locale === 'vi' ? 'vi' : null) + (query ? '#' + query : '');
}

function announce() {
  window.dispatchEvent(new Event(ROUTE_EVENT));
}

/** Go to an in-app href made by `routeHref`, adding a history entry. */
export function navigate(href: string) {
  if (routeMode === 'hash') {
    location.hash = href.startsWith('#') ? href.slice(1) : href;
    return;
  }
  history.pushState(null, '', href);
  window.scrollTo(0, 0);
  announce();
}

/** Change the current URL's locale, options or (for a tool's preset pages) page without adding a history entry. */
export function replaceRoute(change: { locale?: Locale; query?: string; page?: string }) {
  const route = currentRoute();
  const query = change.query ?? route.query;
  const page = change.page ?? route.page;
  if (routeMode === 'hash') {
    history.replaceState(history.state, '', '#' + page + (query ? '?' + query : ''));
    if (page !== route.page) announce();
    return;
  }
  const locale = change.locale ?? route.locale ?? 'en';
  const href = routeHref(page, locale, query);
  if (href === location.pathname + location.hash) return;
  history.replaceState(history.state, '', href || location.pathname);
  if (change.locale || page !== route.page) announce();
}

/**
 * Web only, before the first render: turn an old `#page?options` link into its path URL, and send a bare
 * (English) URL to `/vi/` when the visitor prefers Vietnamese. Search engines get the URL they asked for.
 */
export function normalizeStartUrl(isKnownPage: (page: string) => boolean, preferred: Locale) {
  if (routeMode !== 'path') return;
  const route = currentRoute();
  const legacy = splitRoute(location.hash);
  const fromHash = legacy.route && isKnownPage(legacy.route);
  const page = fromHash ? legacy.route : route.page;
  if (!isKnownPage(page)) return;
  const locale = route.locale ?? preferred;
  const href = routeHref(page, locale, fromHash ? legacy.query : route.query);
  if (href !== location.pathname + location.hash || fromHash) history.replaceState(null, '', href);
}

/** In-app link target of an anchor click, or null when the browser should handle it. */
export function internalHref(event: MouseEvent, isKnownPage: (page: string) => boolean): string | null {
  if (routeMode !== 'path' || event.defaultPrevented || event.button !== 0 ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  const anchor = (event.target as Element | null)?.closest?.('a');
  if (!anchor || anchor.hasAttribute('download') || (anchor.target && anchor.target !== '_self')) return null;
  const raw = anchor.getAttribute('href') ?? '';
  if (!raw || raw.startsWith('#')) return null;
  const url = new URL(anchor.href);
  if (url.origin !== location.origin || url.search) return null;
  const parsed = parsePagePath(url.pathname, appRoot.pathname);
  return parsed && isKnownPage(parsed.page) ? url.pathname + url.hash : null;
}
