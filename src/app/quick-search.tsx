import { TextInput, ThemeIcon } from '@mantine/core';
import { BookOpen, Search } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useT } from '../i18n/context.tsx';
import type { MessageKey } from '../i18n/messages/en.ts';
import { cheatSheetRoute, cheatSheets } from '../cheat-sheets/index.ts';
import { matchTools, popularToolIds, toolsById } from './catalog.tsx';
import { navigate } from './router.ts';
import { rankMatches } from './search.ts';
import { usePageHref } from './use-page-href.ts';

function shortcutLabel() {
  if (typeof navigator === 'undefined') return 'Ctrl+K';
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent) ? '⌘K' : 'Ctrl+K';
}

export function QuickSearch({ autoFocus, onNavigate }: { autoFocus?: boolean; onNavigate?: () => void } = {}) {
  const t = useT();
  const href = usePageHref();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const { results, suggested } = useMemo(() => {
    const term = query.trim();
    const sheets = term ? rankMatches(term, cheatSheets, ({ name, keywords, groups }) => ({
      name,
      keywords,
      other: groups.flatMap(({ commands }) => commands.map(([, , example]) => example)),
    })).map(({ id, name }) => ({ id: cheatSheetRoute(id), name, group: t('app.nav.cheatSheets'), icon: BookOpen })) : [];
    const toolRow = ({ id, nameKey, groupKey, icon }: { id: string; nameKey: MessageKey; groupKey: MessageKey; icon: typeof BookOpen }) =>
      ({ id, name: t(nameKey), group: t(groupKey), icon });
    const found = [...matchTools(query, t).map(toolRow), ...sheets].slice(0, 8);
    if (found.length || !term) return { results: found, suggested: false };
    return { results: popularToolIds.flatMap((id) => toolsById.get(id) ?? []).map(toolRow), suggested: true };
  }, [query, t]);
  const showList = open && (query.trim().length > 0 || results.length > 0);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      inputRef.current?.focus();
      setOpen(true);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onPointer);
    return () => document.removeEventListener('mousedown', onPointer);
  }, []);

  useEffect(() => { setActive(0); }, [query]);

  function go(id: string) {
    navigate(href(id));
    setQuery('');
    setOpen(false);
    inputRef.current?.blur();
    onNavigate?.();
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!showList) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => Math.min(index + 1, Math.max(results.length - 1, 0)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter' && results[active]) {
      event.preventDefault();
      go(results[active].id);
    } else if (event.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
    }
  }

  return <div className="quick-search" ref={rootRef}>
    <TextInput ref={inputRef} type="search" autoComplete="off" spellCheck={false} maxLength={150}
      aria-label={t('app.search.aria')} aria-expanded={showList} aria-controls={listId}
      aria-autocomplete="list" role="combobox" data-autofocus={autoFocus || undefined}
      aria-activedescendant={showList && results[active] ? listId + '-' + active : undefined}
      leftSection={<Search size={18} aria-hidden="true" />}
      rightSection={<kbd className="search-kbd">{shortcutLabel()}</kbd>}
      rightSectionWidth={72}
      placeholder={t('app.search.placeholder')}
      value={query}
      onFocus={() => setOpen(true)}
      onChange={(event) => { setQuery(event.currentTarget.value); setOpen(true); }}
      onKeyDown={onKeyDown} />
    {showList && <div className="quick-search-list">
      {suggested && <p className="quick-search-empty" role="status">{t('app.search.empty')}</p>}
      <ul id={listId} role="listbox" aria-label={t('app.search.aria')}>
      {results.map((tool, index) => {
          const Icon = tool.icon;
          return <li key={tool.id} id={listId + '-' + index} role="option" aria-selected={index === active}>
            <a className={index === active ? 'active' : undefined} href={href(tool.id)}
              onMouseEnter={() => setActive(index)}
              onClick={(event) => { event.preventDefault(); go(tool.id); }}>
              <ThemeIcon size={34} variant="light"><Icon size={18} aria-hidden="true" /></ThemeIcon>
              <span>
                <strong>{tool.name}</strong>
                <small>{tool.group}</small>
              </span>
            </a>
          </li>;
        })}
      </ul>
    </div>}
  </div>;
}
