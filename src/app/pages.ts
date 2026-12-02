import { cheatSheetForRoute } from '../cheat-sheets/index.ts';
import { toolsById } from './catalog.tsx';
import { appPageMeta } from './page-meta.ts';

export { appPageMeta };

/** Every route the app can show: the catalog, app pages, tools and cheat sheets. */
export function isKnownPage(page: string) {
  return page === 'history' || toolsById.has(page) || Object.hasOwn(appPageMeta, page) || Boolean(cheatSheetForRoute(page));
}
