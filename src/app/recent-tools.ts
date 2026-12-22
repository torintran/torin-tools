import { useEffect, useState } from 'react';

/**
 * Recent and pinned tools. Only registered IDs of tools and their preset pages are stored, never inputs or results.
 * Key: `torin.tools.v1` → {"recent":["json-formatter"],"pinned":["jwt"]}
 */
export const TOOLS_KEY = 'torin.tools.v1';
export const RECENT_LIMIT = 6;
export const PINNED_LIMIT = 12;

export type ToolLists = { recent: string[]; pinned: string[] };
type Store = Pick<Storage, 'getItem' | 'setItem'>;

const empty: ToolLists = { recent: [], pinned: [] };

function cleanIds(value: unknown, known: (id: string) => boolean, limit: number): string[] {
  if (!Array.isArray(value)) return [];
  const ids: string[] = [];
  for (const id of value) {
    if (typeof id === 'string' && known(id) && !ids.includes(id)) ids.push(id);
    if (ids.length >= limit) break;
  }
  return ids;
}

export function readToolLists(storage: Pick<Storage, 'getItem'> | undefined, known: (id: string) => boolean): ToolLists {
  try {
    const raw = storage?.getItem(TOOLS_KEY);
    if (!raw || raw.length > 4_096) return empty;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return empty;
    const { recent, pinned } = value as Record<string, unknown>;
    return { recent: cleanIds(recent, known, RECENT_LIMIT), pinned: cleanIds(pinned, known, PINNED_LIMIT) };
  } catch {
    return empty;
  }
}

function write(storage: Store, lists: ToolLists) {
  storage.setItem(TOOLS_KEY, JSON.stringify({ recent: lists.recent, pinned: lists.pinned }));
}

/** `replaces`: other pages of the same tool, so trying its modes does not push everything else out. */
export function addRecent(storage: Store, known: (id: string) => boolean, id: string, replaces: readonly string[] = []): ToolLists {
  const lists = readToolLists(storage, known);
  if (!known(id)) return lists;
  const next = { ...lists, recent: [id, ...lists.recent.filter((item) => item !== id && !replaces.includes(item))].slice(0, RECENT_LIMIT) };
  write(storage, next);
  return next;
}

export function togglePinned(storage: Store, known: (id: string) => boolean, id: string): ToolLists {
  const lists = readToolLists(storage, known);
  if (!known(id)) return lists;
  const pinned = lists.pinned.includes(id)
    ? lists.pinned.filter((item) => item !== id)
    : [...lists.pinned, id].slice(0, PINNED_LIMIT);
  const next = { ...lists, pinned };
  write(storage, next);
  return next;
}

export function clearRecent(storage: Store, known: (id: string) => boolean): ToolLists {
  const next = { ...readToolLists(storage, known), recent: [] };
  write(storage, next);
  return next;
}

function localStore(): Storage | undefined {
  try { return window.localStorage; } catch { return undefined; }
}

/** React state for recent/pinned tools, synced across tabs. Storage failures keep working in memory. */
export function useToolLists(known: (id: string) => boolean) {
  const [lists, setLists] = useState<ToolLists>(() => readToolLists(localStore(), known));

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === TOOLS_KEY || event.key === null) setLists(readToolLists(localStore(), known));
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [known]);

  function update(change: (storage: Store) => ToolLists, fallback: (current: ToolLists) => ToolLists) {
    const storage = localStore();
    try {
      if (storage) { setLists(change(storage)); return; }
    } catch { /* Blocked or full storage: keep the change for this page only. */ }
    setLists(fallback);
  }

  return {
    ...lists,
    visit: (id: string, replaces: readonly string[]) => update((storage) => addRecent(storage, known, id, replaces),
      (current) => ({ ...current, recent: [id, ...current.recent.filter((item) => item !== id && !replaces.includes(item))].slice(0, RECENT_LIMIT) })),
    clearRecent: () => update((storage) => clearRecent(storage, known), (current) => ({ ...current, recent: [] })),
    togglePin: (id: string) => update((storage) => togglePinned(storage, known, id),
      (current) => ({ ...current, pinned: current.pinned.includes(id)
        ? current.pinned.filter((item) => item !== id) : [...current.pinned, id].slice(0, PINNED_LIMIT) })),
  };
}
