import { useLocale } from '../i18n/context.tsx';
import { routeHref } from './router.ts';

/** In-app link target for a page in the current locale: `/vi/jwt/` on the web, `#jwt` in the desktop app. */
export function usePageHref() {
  const { locale } = useLocale();
  return (page: string, query?: string) => routeHref(page, locale, query);
}
