import { lazy, Suspense, useEffect, useState } from 'react';
import { Alert, Button, Drawer, NavLink } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
import { ChevronDown, ShieldCheck, Coffee, History, Info, LayoutGrid, Menu, Pin, PinOff, Search, Send, type LucideIcon } from 'lucide-react';
import { cheatSheetForRoute, cheatSheets, cheatSheetsRoute } from '../cheat-sheets/index.ts';
import { CheatSheets } from '../cheat-sheets/view.tsx';
import { useLocale, useT, type Locale } from '../i18n/context.tsx';
import { About } from './about.tsx';
import { AppChrome } from './app-chrome.tsx';
import { BrandIcon } from './brand-icons.tsx';
import { Catalog, CategoryPage, isEntryId, pagesOfSameTool, RelatedTools, toolForRoute, toolGroups } from './catalog.tsx';
import { categories, categoryForRoute } from './categories.ts';
import { ToolPresetContext } from './url-options.ts';
import { Downloads } from './downloads.tsx';
import { QuickSearch } from './quick-search.tsx';
import { useToolLists } from './recent-tools.ts';
import { appPageMeta, isKnownPage } from './pages.ts';
import { assetUrl, currentRoute, internalHref, navigate, routeHref, ROUTE_EVENT } from './router.ts';
import { donate, hasDonate, socialLinks } from './support-config.ts';
import { HistoryConsent } from './history/consent.tsx';
import { UpdatePrompt } from './update-prompt.tsx';
import { onOpenHistory, openHistory } from './history/events.ts';
import { useHistorySettings } from './history/react.ts';

const HistoryPanel = lazy(() => import('./history/panel.tsx'));

type InstallEvent = Event & { prompt: () => Promise<void> };

function currentPage(): string {
  const id = currentRoute().page;
  return id !== 'history' && isKnownPage(id) ? id : 'tools';
}

function coffeeHref(aboutHref: string) {
  const buyMeACoffee = donate.buyMeACoffee.trim();
  if (buyMeACoffee) return { href: buyMeACoffee, external: true };
  const paypal = donate.paypal.trim();
  if (paypal) return { href: paypal, external: true };
  return { href: aboutHref, external: false };
}

const noPreset = {};

export function App() {
  const t = useT();
  const { locale, setLocale } = useLocale();
  const [selected, setSelected] = useState(currentPage);
  const [install, setInstall] = useState<InstallEvent>();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [history, setHistory] = useState<{ open: boolean; tool?: string }>({ open: false });
  const historySettings = useHistorySettings();
  const lists = useToolLists(isEntryId);
  const isMobile = useMediaQuery('(max-width: 760px)') === true;
  const isCatalog = selected === 'tools';

  useEffect(() => onOpenHistory((toolId) => {
    setMenuOpen(false);
    setSearchOpen(false);
    setHistory({ open: true, tool: toolId });
  }), []);

  useEffect(() => {
    const change = () => {
      setSelected(currentPage());
      setMenuOpen(false);
      setSearchOpen(false);
    };
    const available = (event: Event) => { event.preventDefault(); setInstall(event as InstallEvent); };
    const blockFileNavigation = (event: DragEvent) => {
      if (event.defaultPrevented || !event.dataTransfer?.types.includes('Files')) return;
      event.preventDefault();
      if (event.type === 'dragover') event.dataTransfer.dropEffect = 'none';
    };
    const followLink = (event: MouseEvent) => {
      const href = internalHref(event, isKnownPage);
      if (!href) return;
      event.preventDefault();
      navigate(href);
    };
    window.addEventListener('hashchange', change);
    window.addEventListener('popstate', change);
    window.addEventListener(ROUTE_EVENT, change);
    document.addEventListener('click', followLink);
    window.addEventListener('beforeinstallprompt', available);
    window.addEventListener('dragover', blockFileNavigation);
    window.addEventListener('drop', blockFileNavigation);
    return () => {
      window.removeEventListener('hashchange', change);
      window.removeEventListener('popstate', change);
      window.removeEventListener(ROUTE_EVENT, change);
      document.removeEventListener('click', followLink);
      window.removeEventListener('beforeinstallprompt', available);
      window.removeEventListener('dragover', blockFileNavigation);
      window.removeEventListener('drop', blockFileNavigation);
    };
  }, []);

  const shown = toolForRoute(selected);
  const tool = shown?.tool;
  const toolPage = shown?.page;
  const cheatSheet = selected === cheatSheetsRoute ? cheatSheets[0] : cheatSheetForRoute(selected);
  const category = tool ? categories.find(({ groupKey }) => groupKey === tool.groupKey) : categoryForRoute(selected);
  const activeCategory = category?.id;
  const pageMeta = tool ? undefined : category ?? appPageMeta[(cheatSheet ? cheatSheetsRoute : selected) as keyof typeof appPageMeta];
  const pageName = toolPage ? t(toolPage.nameKey) : tool ? t(tool.nameKey) : pageMeta ? t(pageMeta.nameKey) : t('app.nav.tools');
  const heading = isCatalog ? t('home.title') : pageName;
  const pageDescription = toolPage ? t(toolPage.descriptionKey) : tool ? t(tool.descriptionKey) : pageMeta ? t(pageMeta.descriptionKey) : '';
  const pinned = lists.pinned.includes(selected);
  const social = socialLinks();
  const href = (page: string) => routeHref(page, locale);
  const coffee = hasDonate() ? coffeeHref(href('about')) : undefined;

  // Accordion: one group open at a time, following the current tool.
  const [openGroup, setOpenGroup] = useState<string | undefined>(activeCategory);
  useEffect(() => { if (activeCategory) setOpenGroup(activeCategory); }, [activeCategory]);

  const { visit } = lists;
  useEffect(() => { if (tool) visit(selected, pagesOfSameTool(selected)); }, [selected]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    document.title = isCatalog ? t('app.title') : pageName + ' · Torin Tools';
  }, [isCatalog, pageName, t]);

  useEffect(() => {
    if (!isMobile) setMenuOpen(false);
  }, [isMobile]);

  function navLink(id: string, name: string, Icon: LucideIcon) {
    const active = selected === id || (id === cheatSheetsRoute && Boolean(cheatSheet)) || (Boolean(toolPage) && tool?.id === id);
    return <NavLink key={id} href={href(id)} active={active}
      aria-current={active ? 'page' : undefined} label={name}
      leftSection={<Icon className="nav-icon" size={18} aria-hidden="true" />}
      onClick={() => setMenuOpen(false)} />;
  }

  function toolNav(prefix: string) {
    return <>
      <div className="nav-group">{navLink('tools', t('app.nav.tools'), appPageMeta.tools.icon)}</div>
      {toolGroups.map((group) => {
        const { id: categoryId, groupKey, icon: GroupIcon } = group.category;
        const open = openGroup === categoryId;
        const id = prefix + '-' + categoryId;
        return <div className="nav-group" key={categoryId}>
          <button type="button" className="nav-group-toggle" aria-expanded={open} aria-controls={id}
            onClick={() => setOpenGroup(open ? undefined : categoryId)}>
            <GroupIcon className="nav-group-icon" size={17} aria-hidden="true" />
            <span>{t(groupKey)}</span>
            <span className="nav-group-count" aria-hidden="true">{group.entries.length}</span>
            <ChevronDown className="nav-group-chevron" size={16} aria-hidden="true" />
          </button>
          <div id={id} className="nav-group-items" hidden={!open}>
            {navLink(categoryId, t('home.viewAll', { count: group.entries.length }), LayoutGrid)}
            {group.tools.map((item) => navLink(item.id, t(item.nameKey), item.icon))}
          </div>
        </div>;
      })}
      <div className="nav-group support-links">
        {navLink(cheatSheetsRoute, t('app.nav.cheatSheets'), appPageMeta[cheatSheetsRoute].icon)}
        {navLink('downloads', t('app.nav.downloads'), appPageMeta.downloads.icon)}
      </div>
    </>;
  }

  return <>
    <a className="skip" href="#main" onClick={(event) => {
      event.preventDefault();
      document.getElementById('main')?.focus();
    }}>{t('app.skip')}</a>
    <div className="layout">
      <aside className="desktop-nav">
        <a className="brand" href={href('tools')} aria-label={t('app.brandHome')}>
          <img src={assetUrl('Torin_Logo_Ngang_Nen_Toi.svg')} alt="" width="154" height="40" />
          <span>Tools</span>
        </a>
        <nav aria-label={t('app.nav.aria')}>{toolNav('desktop')}</nav>
      </aside>
      <main id="main" tabIndex={-1}>
        <div className="mobile-bar">
          <Button type="button" variant="subtle" size="compact-sm" className="chrome-icon menu-button"
            aria-label={t('app.nav.menu')} aria-expanded={menuOpen} aria-controls="mobile-nav"
            onClick={() => setMenuOpen(true)}>
            <Menu size={20} aria-hidden="true" />
          </Button>
          <a className="mobile-brand" href={href('tools')} aria-label={t('app.brandHome')}>
            <img src={assetUrl('Torin_Logo_Ngang.svg')} alt="" width="120" height="32" />
          </a>
          <Button type="button" variant="subtle" className="chrome-icon menu-button"
            aria-label={t('app.search.open')} aria-expanded={searchOpen} aria-controls="mobile-search"
            onClick={() => setSearchOpen(true)}>
            <Search size={20} aria-hidden="true" />
          </Button>
          <Button type="button" variant="subtle" className="chrome-icon menu-button"
            aria-label={t('history.title')} aria-expanded={history.open} aria-controls="history-drawer"
            onClick={() => openHistory()}>
            <History size={20} aria-hidden="true" />
          </Button>
          <div className="lang-switch" role="group" aria-label={t('app.lang')}>
            {(['en', 'vi'] as const).map((code: Locale) => <Button key={code} type="button" size="compact-sm"
              variant={locale === code ? 'filled' : 'subtle'} aria-pressed={locale === code}
              onClick={() => setLocale(code)}>
              {code === 'en' ? 'EN' : 'VI'}
            </Button>)}
          </div>
        </div>
        <div className="desktop-chrome"><AppChrome showQuickSearch={!isCatalog && !isMobile} /></div>
        <header className={isCatalog ? 'home-hero' : undefined}>
          {(tool || category) && <p className="breadcrumb"><a href={href('tools')}>{t('app.breadcrumb.tools')}</a>
            {tool && category && <><span aria-hidden="true"> / </span><a href={href(category.id)}>{t(category.groupKey)}</a></>}
            {tool && toolPage && <><span aria-hidden="true"> / </span><a href={href(tool.id)}>{t(tool.nameKey)}</a></>}
          </p>}
          <div className="page-title">
            <h1>{heading}</h1>
            {tool && <Button type="button" variant="subtle" size="compact-sm" className="pin-button"
              aria-pressed={pinned}
              leftSection={pinned ? <PinOff size={16} aria-hidden="true" /> : <Pin size={16} aria-hidden="true" />}
              onClick={() => lists.togglePin(selected)}>
              {pinned ? t('app.unpin') : t('app.pin')}
            </Button>}
            {tool && <Button type="button" variant="subtle" size="compact-sm" className="pin-button"
              aria-label={t('history.forTool')} aria-controls="history-drawer"
              leftSection={<History size={16} aria-hidden="true" />} onClick={() => openHistory(tool.id)}>
              {t('history.button')}
            </Button>}
          </div>
          <p className={tool ? 'page-description tool-description' : 'page-description'}>{pageDescription}</p>
        </header>
        {isCatalog && <Catalog shortcutEnabled={!menuOpen && !searchOpen} lists={lists} />}
        {!tool && category && <CategoryPage category={category} />}
        {cheatSheet && <CheatSheets key={cheatSheet.id} sheet={cheatSheet} />}
        {selected === 'downloads' && <Downloads install={Boolean(install)} installApp={() => {
          void install?.prompt();
          setInstall(undefined);
        }} />}
        {selected === 'about' && <About />}
        {tool && <>
          <Alert className="privacy-note" variant="light" role="note" icon={<ShieldCheck size={18} aria-hidden="true" />}>
            {tool.dataFlow === 'local'
              ? <><span className="privacy-full">{t(historySettings.enabled ? 'app.privacy.localHistory' : 'app.privacy.local')}</span>
                <span className="privacy-short">{t(historySettings.enabled ? 'app.privacy.localHistoryShort' : 'app.privacy.localShort')}</span></>
              : t('app.privacy.postman')}
          </Alert>
          <Suspense fallback={<p role="status">{t('app.loadingTool')}</p>}>
            <ToolPresetContext.Provider value={toolPage?.options ?? noPreset}>
              <tool.View key={tool.id} />
            </ToolPresetContext.Provider>
          </Suspense>
          <RelatedTools id={selected} />
        </>}
      </main>
    </div>
    <Drawer id="mobile-nav" className="mobile-drawer" opened={menuOpen} onClose={() => setMenuOpen(false)}
      position="left" size={320} title={t('app.nav.menu')} padding="md"
      zIndex={400}>
      <nav className="drawer-nav" aria-label={t('app.nav.aria')}>{toolNav('drawer')}</nav>
      <div className="drawer-actions">
        {social.map(({ id, url }) => {
          const label = t(id === 'github' ? 'about.github' : id === 'x' ? 'about.x' : 'about.telegram');
          const icon = id === 'telegram'
            ? <Send size={18} aria-hidden="true" />
            : <BrandIcon kind={id} size={18} />;
          return <Button key={id} component="a" href={url} target="_blank" rel="noopener noreferrer"
            variant="subtle" size="compact-sm" className="chrome-icon" aria-label={label} title={label}
            onClick={() => setMenuOpen(false)}>
            {icon}
          </Button>;
        })}
        <Button component="a" href={href('about')} variant="subtle" size="compact-sm" className="chrome-icon"
          aria-label={t('app.nav.about')} title={t('app.nav.about')}
          onClick={() => setMenuOpen(false)}>
          <Info size={18} aria-hidden="true" />
        </Button>
        {coffee && <Button component="a" href={coffee.href}
          target={coffee.external ? '_blank' : undefined}
          rel={coffee.external ? 'noopener noreferrer' : undefined}
          variant="filled" size="compact-sm" className="coffee-button"
          leftSection={<Coffee size={16} aria-hidden="true" />}
          onClick={() => setMenuOpen(false)}>
          {t('about.buyMeACoffee')}
        </Button>}
      </div>
    </Drawer>
    <Drawer id="history-drawer" className="history-drawer" opened={history.open}
      onClose={() => setHistory((current) => ({ ...current, open: false }))}
      position="right" size={isMobile ? '100%' : 460} title={t('history.title')} padding="md" zIndex={405}>
      {history.open && <Suspense fallback={<p role="status">{t('app.loadingTool')}</p>}>
        <HistoryPanel initialTool={history.tool} onClose={() => setHistory((current) => ({ ...current, open: false }))} />
      </Suspense>}
    </Drawer>
    <HistoryConsent />
    <UpdatePrompt />
    <Drawer id="mobile-search" className="mobile-search" opened={searchOpen} onClose={() => setSearchOpen(false)}
      position="top" size="100%" title={t('app.search.aria')} padding="md" zIndex={410}>
      {searchOpen && <QuickSearch autoFocus onNavigate={() => setSearchOpen(false)} />}
    </Drawer>
  </>;
}
