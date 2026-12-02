import { lazy, useRef, useState } from 'react';
import { Badge, Button, Card, TextInput, ThemeIcon } from '@mantine/core';
import { useHotkeys } from '@mantine/hooks';
import { ArrowUpRight, Clock, HardDrive, MonitorDown, Pin, Search, ShieldCheck } from 'lucide-react';
import { useT } from '../i18n/context.tsx';
import type { MessageKey } from '../i18n/messages/en.ts';
import type { Translate } from '../i18n/translate.ts';
import { rankMatches } from './search.ts';
import type { ToolDefinition, ToolPage } from './tool.ts';
import type { useToolLists } from './recent-tools.ts';
import { usePageHref } from './use-page-href.ts';

const groupOrder: MessageKey[] = [
  'groups.encoding', 'groups.converters', 'groups.text', 'groups.tokens', 'groups.security', 'groups.generators', 'groups.api',
];
const definitions = import.meta.glob<ToolDefinition>('../tools/*/tool.ts', { eager: true, import: 'default' });
const reservedIds = new Set(['tools', 'history', 'downloads', 'about', 'cheat-sheets']);
export const tools = Object.values(definitions).map((definition) => {
  if (!/^[a-z][a-z0-9-]*$/.test(definition.id) || reservedIds.has(definition.id)) {
    throw new Error('Invalid or duplicate tool ID: ' + definition.id);
  }
  reservedIds.add(definition.id);
  return { ...definition, View: lazy(definition.load) };
}).sort((a, b) => a.id.localeCompare(b.id));

export type CatalogTool = typeof tools[number];
export const toolsById = new Map(tools.map((tool) => [tool.id, tool]));
export const isToolId = (id: string) => toolsById.has(id);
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
export const toolGroups = [...new Set([...groupOrder, ...tools.map((tool) => tool.groupKey)])]
  .map((key) => ({ key, tools: tools.filter((tool) => tool.groupKey === key) }))
  .filter((group) => group.tools.length);

/** Shown when a search has no results, most-used first. */
export const popularToolIds = ['json-formatter', 'jwt', 'base64', 'uuid', 'date-time-converter'];

export function matchTools(query: string, t: Translate) {
  return rankMatches(query, tools, (tool) => ({
    name: t(tool.nameKey),
    keywords: tool.keywords,
    other: [t(tool.groupKey), t(tool.descriptionKey)],
  }));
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
    <ul>{ids.map((id) => {
      const tool = toolsById.get(id)!;
      const ToolIcon = tool.icon;
      return <li key={id}><a href={href(id)}><ToolIcon size={16} aria-hidden="true" />{t(tool.nameKey)}</a></li>;
    })}</ul>
  </section>;
}

export function Catalog({ shortcutEnabled, lists }: { shortcutEnabled: boolean; lists: ToolLists }) {
  const t = useT();
  const href = usePageHref();
  const searchInput = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const results = matchTools(search, t);

  useHotkeys(shortcutEnabled ? [['mod+k', () => searchInput.current?.focus()]] : [], []);

  return <>
    <div className="catalog-intro">
      <ul className="trust-badges" aria-label={t('catalog.trust')}>
        <li><ShieldCheck size={16} aria-hidden="true" />{t('catalog.trust.local')}</li>
        <li><HardDrive size={16} aria-hidden="true" />{t('catalog.trust.noStore')}</li>
        <li><MonitorDown size={16} aria-hidden="true" />{t('catalog.trust.install')}</li>
      </ul>
    </div>
    <TextInput ref={searchInput} className="catalog-search" label={t('catalog.search')} type="search"
      leftSection={<Search size={18} aria-hidden="true" />}
      autoComplete="off" spellCheck={false} placeholder={t('catalog.placeholder')} maxLength={150}
      value={search} onChange={(event) => setSearch(event.target.value)} />
    {!search && <div className="tool-shortcut-groups">
      <ToolChips ids={lists.pinned} label={t('catalog.pinned')} icon={Pin} />
      <ToolChips ids={lists.recent} label={t('catalog.recent')} icon={Clock}
        action={<Button type="button" variant="subtle" size="compact-xs" className="shortcut-clear"
          onClick={lists.clearRecent}>{t('catalog.clearRecent')}</Button>} />
    </div>}
    {results.length === 0 ? <div className="empty-state catalog-empty" role="status">
      <p>{t('catalog.empty', { query: search.trim() })}</p>
      <p>{t('catalog.emptyHint')}</p>
      <ul className="tool-shortcuts-list">{popularToolIds.filter(isToolId).map((id) => {
        const tool = toolsById.get(id)!;
        return <li key={id}><a href={href(id)}>{t(tool.nameKey)}</a></li>;
      })}</ul>
      <Button type="button" variant="light" onClick={() => { setSearch(''); searchInput.current?.focus(); }}>
        {t('catalog.showAll')}
      </Button>
    </div> :
      <ul className="catalog" aria-label={t('catalog.aria')}>
        {results.map(({ icon: Icon, ...tool }) => <li key={tool.id}>
          <Card component="a" withBorder className="tool-card" href={href(tool.id)}
            aria-labelledby={tool.id + '-title'} aria-describedby={tool.id + '-description'}>
            <span className="tool-card-top" aria-hidden="true">
              <ThemeIcon size={46} variant="light" className="tool-card-icon"><Icon size={22} /></ThemeIcon>
              <ArrowUpRight className="card-arrow" size={19} />
            </span>
            <Badge variant="light" className="tool-card-group">{t(tool.groupKey)}</Badge>
            <h2 className="tool-card-title" id={tool.id + '-title'}>{t(tool.nameKey)}</h2>
            <p className="tool-card-description" id={tool.id + '-description'}>{t(tool.descriptionKey)}</p>
          </Card>
        </li>)}
      </ul>}
  </>;
}
