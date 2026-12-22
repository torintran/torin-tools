import { lazy, useRef, useState } from 'react';
import { Button, TextInput } from '@mantine/core';
import { useHotkeys } from '@mantine/hooks';
import { ArrowRight, Clock, HardDrive, MonitorDown, Pin, Search, ShieldCheck } from 'lucide-react';
import { useT } from '../i18n/context.tsx';
import { en } from '../i18n/messages/en.ts';
import type { MessageKey } from '../i18n/messages/en.ts';
import { vi } from '../i18n/messages/vi.ts';
import type { Translate } from '../i18n/translate.ts';
import { categories, type Category } from './categories.ts';
import { rankMatches } from './search.ts';
import type { ToolDefinition, ToolPage } from './tool.ts';
import type { useToolLists } from './recent-tools.ts';
import { usePageHref } from './use-page-href.ts';

const definitions = import.meta.glob<ToolDefinition>('../tools/*/tool.ts', { eager: true, import: 'default' });
const reservedIds = new Set<string>(['tools', 'history', 'downloads', 'about', 'cheat-sheets', ...categories.map(({ id }) => id)]);
export const tools = Object.values(definitions).map((definition) => {
  if (!/^[a-z][a-z0-9-]*$/.test(definition.id) || reservedIds.has(definition.id)) {
    throw new Error('Invalid or duplicate tool ID: ' + definition.id);
  }
  if (!categories.some(({ groupKey }) => groupKey === definition.groupKey)) throw new Error('Tool without a category: ' + definition.id);
  reservedIds.add(definition.id);
  return { ...definition, View: lazy(definition.load) };
}).sort((a, b) => a.id.localeCompare(b.id));

export type CatalogTool = typeof tools[number];
export const toolsById = new Map(tools.map((tool) => [tool.id, tool]));
export const toolPages = new Map(tools.flatMap((tool) => (tool.pages ?? []).map((page) => {
  if (!/^[a-z][a-z0-9-]*$/.test(page.id) || reservedIds.has(page.id)) throw new Error('Invalid or duplicate tool page ID: ' + page.id);
  reservedIds.add(page.id);
  return [page.id, { tool, page }] as const;
})));

/** The tool shown at a route: a tool's own page, or one of its preset pages. */
export function toolForRoute(id: string): { tool: CatalogTool; page?: ToolPage } | undefined {
  const tool = toolsById.get(id);
  return tool ? { tool } : toolPages.get(id);
}

/** Anything with its own page that a visitor would call a tool: a tool, or one of its preset pages. */
export type Entry = { id: string; nameKey: MessageKey; descriptionKey: MessageKey; tool: CatalogTool; preset: boolean };
const entryOf = (tool: CatalogTool): Entry => ({ id: tool.id, nameKey: tool.nameKey, descriptionKey: tool.descriptionKey, tool, preset: false });
/** A tool is followed by its preset pages, so related pages stay together in lists. */
export const entries: readonly Entry[] = tools.flatMap((tool) => [entryOf(tool),
  ...(tool.pages ?? []).map(({ id, nameKey, descriptionKey }): Entry => ({ id, nameKey, descriptionKey, tool, preset: true }))]);
const entriesById = new Map(entries.map((entry) => [entry.id, entry]));
export const isEntryId = (id: string) => entriesById.has(id);
export const findEntries = (ids: readonly string[]) => ids.flatMap((id) => entriesById.get(id) ?? []);
/** IDs of the pages of the same tool, the given one included. */
export const pagesOfSameTool = (id: string) => {
  const tool = entriesById.get(id)?.tool;
  return entries.filter((entry) => entry.tool === tool).map((entry) => entry.id);
};

export const toolGroups = categories.map((category) => ({
  category,
  tools: tools.filter((tool) => tool.groupKey === category.groupKey),
  entries: entries.filter(({ tool }) => tool.groupKey === category.groupKey),
}));

/** Tiles on the home page, also suggested when a search has no results. */
export const popularToolIds = ['json-formatter', 'jwt', 'base64', 'uuid', 'date-time-converter', 'percentage-calculator', 'word-counter', 'password-generator'];

/** Tools and preset pages for a query. A preset page matches on its own names (both languages) and description. */
export function matchTools(query: string, t: Translate) {
  return rankMatches(query, entries, ({ nameKey, descriptionKey, tool, preset }) => ({
    name: t(nameKey),
    keywords: preset ? [en[nameKey], vi[nameKey]] : tool.keywords,
    other: preset ? [t(descriptionKey)] : [t(tool.groupKey), t(descriptionKey)],
  }));
}

/** Pages to try next: neighbours from the same tool first, then other tools of the category. */
function relatedEntries(id: string, limit = 6): readonly Entry[] {
  const current = entriesById.get(id);
  if (!current) return [];
  const siblings = entries.filter(({ tool }) => tool === current.tool);
  const at = siblings.indexOf(current);
  const nearby = [...siblings.slice(at + 1), ...siblings.slice(0, at)];
  const category = tools.filter((tool) => tool.groupKey === current.tool.groupKey);
  const from = category.indexOf(current.tool);
  const others = [...category.slice(from + 1), ...category.slice(0, from)].map(entryOf);
  const fromSiblings = nearby.slice(0, Math.max(limit / 2, limit - others.length));
  return [...fromSiblings, ...others].slice(0, limit);
}

type ToolLists = ReturnType<typeof useToolLists>;

function ToolChips({ ids, label, icon: Icon, action }: {
  ids: string[];
  label: string;
  icon: typeof Pin;
  action?: React.ReactNode;
}) {
  const t = useT();
  const href = usePageHref();
  if (!ids.length) return null;
  return <section className="tool-shortcuts" aria-label={label}>
    <h2><Icon size={16} aria-hidden="true" />{label}{action}</h2>
    <ul>{findEntries(ids).map(({ id, nameKey, tool: { icon: ToolIcon } }) =>
      <li key={id}><a href={href(id)}><ToolIcon size={16} aria-hidden="true" />{t(nameKey)}</a></li>)}</ul>
  </section>;
}

/** Compact rows: icon, name and one line on what the tool does. */
function EntryList({ items, label, headingLevel: Heading = 'h2' }: { items: readonly Entry[]; label: string; headingLevel?: 'h2' | 'h3' }) {
  const t = useT();
  const href = usePageHref();
  return <ul className="catalog" aria-label={label}>
    {items.map(({ id, nameKey, descriptionKey, tool: { icon: Icon } }) => <li key={id}>
      <a className="tool-card" href={href(id)} aria-labelledby={id + '-title'} aria-describedby={id + '-description'}>
        <span className="tool-card-icon" aria-hidden="true"><Icon size={20} /></span>
        <Heading className="tool-card-title" id={id + '-title'}>{t(nameKey)}</Heading>
        <p className="tool-card-description" id={id + '-description'}>{t(descriptionKey)}</p>
      </a>
    </li>)}
  </ul>;
}

/** Links to every category, with how many tools each has. */
function CategoryChips({ current }: { current?: string }) {
  const t = useT();
  const href = usePageHref();
  return <nav className="category-chips" aria-label={t('home.jump')}>
    <ul>{toolGroups.map(({ category: { id, groupKey, icon: Icon }, entries: items }) => <li key={id}>
      <a href={href(id)} aria-current={id === current ? 'page' : undefined}>
        <Icon size={16} aria-hidden="true" />{t(groupKey)}<span className="category-count" aria-hidden="true">{items.length}</span>
      </a>
    </li>)}</ul>
  </nav>;
}

export function CategoryPage({ category }: { category: Category }) {
  const t = useT();
  const group = toolGroups.find((item) => item.category === category)!;
  return <>
    <CategoryChips current={category.id} />
    <EntryList items={group.entries} label={t(category.nameKey)} />
  </>;
}

export function RelatedTools({ id }: { id: string }) {
  const t = useT();
  const items = relatedEntries(id);
  if (!items.length) return null;
  return <section className="related-tools" aria-labelledby="related-title">
    <h2 id="related-title" className="section-title">{t('related.title')}</h2>
    <EntryList items={items} label={t('related.title')} headingLevel="h3" />
  </section>;
}

export function Catalog({ shortcutEnabled, lists }: { shortcutEnabled: boolean; lists: ToolLists }) {
  const t = useT();
  const href = usePageHref();
  const searchInput = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const searching = search.trim() !== '';
  const results = searching ? matchTools(search, t) : [];

  useHotkeys(shortcutEnabled ? [['mod+k', () => searchInput.current?.focus()]] : [], []);

  return <>
    <TextInput ref={searchInput} className="catalog-search" size="lg" aria-label={t('catalog.search')} type="search"
      leftSection={<Search size={20} aria-hidden="true" />}
      autoComplete="off" spellCheck={false} placeholder={t('catalog.placeholder')} maxLength={150}
      value={search} onChange={(event) => setSearch(event.target.value)} />
    <ul className="trust-badges" aria-label={t('catalog.trust')}>
      <li><ShieldCheck size={16} aria-hidden="true" />{t('catalog.trust.local')}</li>
      <li><HardDrive size={16} aria-hidden="true" />{t('catalog.trust.noStore')}</li>
      <li><MonitorDown size={16} aria-hidden="true" />{t('catalog.trust.install')}</li>
    </ul>
    {searching && (results.length === 0 ? <div className="empty-state catalog-empty" role="status">
      <p>{t('catalog.empty', { query: search.trim() })}</p>
      <p>{t('catalog.emptyHint')}</p>
      <ul className="tool-shortcuts-list">{findEntries(popularToolIds).map(({ id, nameKey }) =>
        <li key={id}><a href={href(id)}>{t(nameKey)}</a></li>)}</ul>
      <Button type="button" variant="light" onClick={() => { setSearch(''); searchInput.current?.focus(); }}>
        {t('catalog.showAll')}
      </Button>
    </div> : <EntryList items={results} label={t('catalog.aria')} />)}
    {!searching && <>
      <div className="tool-shortcut-groups">
        <ToolChips ids={lists.pinned} label={t('catalog.pinned')} icon={Pin} />
        <ToolChips ids={lists.recent} label={t('catalog.recent')} icon={Clock}
          action={<Button type="button" variant="subtle" size="compact-xs" className="shortcut-clear"
            onClick={lists.clearRecent}>{t('catalog.clearRecent')}</Button>} />
      </div>
      <section className="popular-tools" aria-labelledby="popular-title">
        <h2 id="popular-title" className="section-title">{t('home.popular')}</h2>
        <ul>{findEntries(popularToolIds).map(({ id, nameKey, tool: { icon: Icon } }) => <li key={id}>
          <a href={href(id)}><span className="tool-card-icon" aria-hidden="true"><Icon size={22} /></span>{t(nameKey)}</a>
        </li>)}</ul>
      </section>
      <CategoryChips />
      {toolGroups.map(({ category: { id, groupKey, descriptionKey, icon: Icon }, tools: items, entries: all }) =>
        <section key={id} className="category-section" aria-labelledby={id + '-heading'}>
          <div className="category-heading">
            <div>
              <h2 id={id + '-heading'} className="section-title"><Icon size={20} aria-hidden="true" />{t(groupKey)}</h2>
              <p>{t(descriptionKey)}</p>
            </div>
            {all.length > items.length && <a className="category-more" href={href(id)} aria-label={t('home.viewAll', { count: all.length }) + ': ' + t(groupKey)}>
              {t('home.viewAll', { count: all.length })}<ArrowRight size={16} aria-hidden="true" />
            </a>}
          </div>
          <EntryList items={items.map(entryOf)} label={t(groupKey)} headingLevel="h3" />
        </section>)}
    </>}
  </>;
}
