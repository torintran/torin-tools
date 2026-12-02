import { cheatSheetForRoute } from '../cheat-sheets/index.ts';
import { toolForRoute } from './catalog.tsx';
import { appPageMeta } from './page-meta.ts';

export { appPageMeta };

/** Every route the app can show: the catalog, app pages, tools and cheat sheets. */
export function isKnownPage(page: string) {
  return page === 'history' || Boolean(toolForRoute(page)) || Object.hasOwn(appPageMeta, page) || Boolean(cheatSheetForRoute(page));
}
