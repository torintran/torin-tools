import '@mantine/core/styles/Switch.css';
import { Alert, Button, Checkbox, Progress, Select, Switch, TextInput } from '@mantine/core';
import { Copy, RotateCcw, Search, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useLocale, useT } from '../../i18n/context.tsx';
import type { MessageKey } from '../../i18n/messages/en.ts';
import { toolsById } from '../catalog.tsx';
import { TOOLS_KEY } from '../recent-tools.ts';
import { navigate, routeHref } from '../router.ts';
import { dayStart, formatBytes, preview } from './format.ts';
import { historyStore, requestRestore, resetHistorySettings, setHistoryEnabled, useHistorySettings } from './react.ts';
import { HISTORY_BUDGET, type HistoryEntry } from './store.ts';

function useSiteUsage() {
  const [usage, setUsage] = useState<number>();
  useEffect(() => {
    let cancelled = false;
    void navigator.storage?.estimate?.().then((estimate) => { if (!cancelled) setUsage(estimate.usage); }, () => {});
    return () => { cancelled = true; };
  }, []);
  return usage;
}

function matches(entry: HistoryEntry, query: string, toolName: string) {
  if (!query) return true;
  const needle = query.toLocaleLowerCase();
  return [toolName, entry.input, entry.output, ...Object.values(entry.extra ?? {})]
    .some((text) => text?.toLocaleLowerCase().includes(needle));
}

/** Contents of the History & data drawer. Loaded on first open. */
export default function HistoryPanel({ initialTool, onClose }: { initialTool?: string; onClose: () => void }) {
  const t = useT();
  const { locale } = useLocale();
  const settings = useHistorySettings();
  const store = historyStore();
  const snapshot = useSyncExternalStore((listener) => store.subscribe(listener), () => store.snapshot());
  const siteUsage = useSiteUsage();
  const [query, setQuery] = useState('');
  const [toolFilter, setToolFilter] = useState<string | null>(initialTool && toolsById.has(initialTool) ? initialTool : null);
  const [confirmOff, setConfirmOff] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearOffline, setClearOffline] = useState(false);
  const [status, setStatus] = useState('');
  const [blocked, setBlocked] = useState(false);

  useEffect(() => { void store.refresh(); }, [store]);
  useEffect(() => { setToolFilter(initialTool && toolsById.has(initialTool) ? initialTool : null); }, [initialTool]);

  const toolName = (id: string) => { const tool = toolsById.get(id); return tool ? t(tool.nameKey) : id; };
  const usedTools = useMemo(() => [...new Set(snapshot.entries.map((entry) => entry.toolId))]
    .map((id) => ({ value: id, label: toolName(id) })).sort((a, b) => a.label.localeCompare(b.label)),
  [snapshot.entries, locale]); // eslint-disable-line react-hooks/exhaustive-deps
  const visible = snapshot.entries.filter((entry) =>
    (!toolFilter || entry.toolId === toolFilter) && matches(entry, query.trim(), toolName(entry.toolId)));

  const days = new Map<number, HistoryEntry[]>();
  for (const entry of visible) {
    const day = dayStart(entry.at);
    days.set(day, [...(days.get(day) ?? []), entry]);
  }
  const today = dayStart(Date.now());
  const dayLabel = (day: number) => day === today ? t('history.today')
    : day === dayStart(today - 1) ? t('history.yesterday')
      : new Date(day).toLocaleDateString(locale, { year: 'numeric', month: 'long', day: 'numeric' });

  async function toggle(enabled: boolean) {
    setStatus('');
    if (!enabled && snapshot.entries.length) { setConfirmOff(true); return; }
    setBlocked(!await setHistoryEnabled(enabled));
  }

  async function turnOff(deleteSaved: boolean) {
    setConfirmOff(false);
    setBlocked(!await setHistoryEnabled(false, deleteSaved));
  }

  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); setStatus(t('clipboard.copied')); }
    catch { setStatus(t('clipboard.unavailable')); }
  }

  function restore(entry: HistoryEntry) {
    requestRestore(entry);
    navigate(routeHref(entry.toolId, locale));
    onClose();
  }

  async function clearAll() {
    await store.clear();
    try {
      window.localStorage.removeItem(TOOLS_KEY);
    } catch { /* Storage blocked. */ }
    resetHistorySettings();
    if (clearOffline && 'caches' in window) {
      for (const key of await caches.keys()) await caches.delete(key);
    }
    setConfirmClear(false);
    setStatus(t('history.cleared'));
    // Recent and pinned lists live in the page state; reload so every part shows the cleared state.
    setTimeout(() => location.reload(), 600);
  }

  const used = Math.min(100, (snapshot.bytes / HISTORY_BUDGET) * 100);

  return <div className="history-panel">
    <section className="history-settings">
      <Switch label={t('history.toggle')} checked={settings.enabled} onChange={(event) => void toggle(event.currentTarget.checked)} />
      <p className="hint">{t('history.note')}</p>
      {confirmOff && <div className="history-confirm" role="group" aria-label={t('history.offConfirm', { count: snapshot.entries.length })}>
        <p>{t('history.offConfirm', { count: snapshot.entries.length })}</p>
        <div className="actions">
          <Button type="button" color="red" onClick={() => void turnOff(true)}>{t('history.offDelete')}</Button>
          <Button type="button" variant="default" onClick={() => void turnOff(false)}>{t('history.offKeep')}</Button>
        </div>
      </div>}
      {blocked && <Alert role="status" className="error" color="red">{t('history.storageBlocked')}</Alert>}
      {!snapshot.persistent && <Alert role="status" color="yellow">{t('history.memoryOnly')}</Alert>}
    </section>

    <section className="history-usage">
      <p>{t(snapshot.entries.length === 1 ? 'history.usageOne' : 'history.usage', {
        count: snapshot.entries.length.toLocaleString(locale),
        size: formatBytes(snapshot.bytes, locale),
        limit: formatBytes(HISTORY_BUDGET, locale),
      })}</p>
      <Progress value={used} aria-label={t('history.usageLabel')} size="sm" />
      {siteUsage !== undefined && <p className="hint">{t('history.siteUsage', { size: formatBytes(siteUsage, locale) })}</p>}
    </section>

    {snapshot.entries.length > 0 && <section className="history-filters">
      <TextInput type="search" label={t('history.search')} value={query} leftSection={<Search size={16} aria-hidden="true" />}
        onChange={(event) => setQuery(event.currentTarget.value)} />
      <Select label={t('history.filter')} value={toolFilter} clearable placeholder={t('history.allTools')}
        data={usedTools} onChange={setToolFilter} comboboxProps={{ zIndex: 450 }} />
      {toolFilter && <Button type="button" variant="subtle" color="red" leftSection={<Trash2 size={16} aria-hidden="true" />}
        onClick={() => { void store.removeTool(toolFilter); setToolFilter(null); }}>
        {t('history.clearTool', { tool: toolName(toolFilter) })}
      </Button>}
    </section>}

    <p role="status" className="clipboard-status">{status}</p>

    {snapshot.entries.length === 0
      ? <p className="empty-state">{settings.enabled ? t('history.empty') : t('history.off')}</p>
      : visible.length === 0
        ? <p className="empty-state">{t('history.noMatch')}</p>
        : [...days].map(([day, entries]) => <section key={day} className="history-day" aria-label={dayLabel(day)}>
          <h3>{dayLabel(day)}</h3>
          <ol className="history-list">
            {entries.map((entry) => {
              const tool = toolsById.get(entry.toolId);
              const name = toolName(entry.toolId);
              const actionKey = tool?.actions[entry.action] as MessageKey | undefined;
              const date = new Date(entry.at);
              return <li key={entry.id} className="history-item">
                <div className="history-item-head">
                  <strong>{name}</strong>
                  {actionKey && <span className="history-action">{t(actionKey)}</span>}
                  <time dateTime={date.toISOString()}>{date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}</time>
                </div>
                {entry.input && <p className="history-preview"><span>{t('history.input')}</span><code>{preview(entry.input)}</code></p>}
                {entry.output && <p className="history-preview"><span>{t('history.output')}</span><code>{preview(entry.output)}</code></p>}
                {entry.omitted?.length ? <p className="hint">{t('history.tooLarge')}: {entry.omitted.join(', ')}</p> : null}
                <div className="history-item-actions">
                  <Button type="button" size="compact-sm" variant="default" leftSection={<RotateCcw size={14} aria-hidden="true" />}
                    aria-label={t('history.restoreLabel', { tool: name })} onClick={() => restore(entry)}>{t('history.restore')}</Button>
                  {entry.output && <Button type="button" size="compact-sm" variant="subtle" leftSection={<Copy size={14} aria-hidden="true" />}
                    onClick={() => void copy(entry.output!)}>{t('history.copyOutput')}</Button>}
                  {entry.input && <Button type="button" size="compact-sm" variant="subtle" leftSection={<Copy size={14} aria-hidden="true" />}
                    onClick={() => void copy(entry.input!)}>{t('history.copyInput')}</Button>}
                  <Button type="button" size="compact-sm" variant="subtle" color="red" className="history-delete"
                    aria-label={t('history.deleteLabel', { tool: name })} title={t('history.delete')}
                    onClick={() => void store.remove([entry.id])}><Trash2 size={16} aria-hidden="true" /></Button>
                </div>
              </li>;
            })}
          </ol>
        </section>)}

    <section className="history-danger">
      {confirmClear
        ? <div className="history-confirm" role="group" aria-label={t('history.clearAll')}>
          <p>{t('history.clearAllConfirm')}</p>
          <Checkbox label={t('history.clearOffline')} checked={clearOffline} onChange={(event) => setClearOffline(event.currentTarget.checked)} />
          <div className="actions">
            <Button type="button" color="red" onClick={() => void clearAll()}>{t('history.clearAllYes')}</Button>
            <Button type="button" variant="default" onClick={() => setConfirmClear(false)}>{t('history.cancel')}</Button>
          </div>
        </div>
        : <Button type="button" variant="subtle" color="red" leftSection={<Trash2 size={16} aria-hidden="true" />}
          onClick={() => setConfirmClear(true)}>{t('history.clearAll')}</Button>}
    </section>
  </div>;
}
