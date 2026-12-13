import { useEffect, useRef, useSyncExternalStore } from 'react';
import { toolsById } from '../catalog.tsx';
import { IndexedDbBackend, openHistoryDb } from './indexeddb.ts';
import { defaultSettings, readHistorySettings, writeHistorySettings, HISTORY_SETTINGS_KEY, type HistorySettings } from './settings.ts';
import { HistoryStore, MemoryBackend, type HistoryBackend, type HistoryDraft, type HistoryEntry } from './store.ts';

/** Within this time an idle save updates the entry it saved last instead of adding one. */
export const EDIT_SESSION_MS = 2 * 60_000;
/** Auto-convert tools save once typing pauses this long. */
export const IDLE_SAVE_MS = 2_000;

function localStore(): Storage | undefined {
  try { return window.localStorage; } catch { return undefined; }
}

// Settings ---------------------------------------------------------------------------------------

const settingsListeners = new Set<() => void>();
let settingsCache: HistorySettings | undefined;

function currentSettings() {
  settingsCache ??= readHistorySettings(localStore());
  return settingsCache;
}

function notifySettings() {
  settingsCache = undefined;
  for (const listener of settingsListeners) listener();
}

function subscribeSettings(listener: () => void) {
  settingsListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === HISTORY_SETTINGS_KEY || event.key === null) notifySettings();
  };
  window.addEventListener('storage', onStorage);
  return () => { settingsListeners.delete(listener); window.removeEventListener('storage', onStorage); };
}

/** Opt-in state, shared by every component and kept in step across tabs. */
export function useHistorySettings(): HistorySettings {
  return useSyncExternalStore(subscribeSettings, currentSettings, () => defaultSettings);
}

/**
 * Records the user's choice. Turning history off with `deleteSaved` also removes every saved entry.
 * Returns false when localStorage is blocked (the choice then cannot be kept and history stays off).
 */
export async function setHistoryEnabled(enabled: boolean, deleteSaved = false): Promise<boolean> {
  const storage = localStore();
  let saved = false;
  try {
    if (storage) { writeHistorySettings(storage, enabled); saved = true; }
  } catch { /* Blocked or full storage. */ }
  notifySettings();
  if (!enabled && deleteSaved) await historyStore().clear();
  return saved;
}

/** Forgets the user's answer (used by "Clear all local data"); history is off and the question returns. */
export function resetHistorySettings() {
  try { localStore()?.removeItem(HISTORY_SETTINGS_KEY); } catch { /* Storage blocked. */ }
  notifySettings();
}

// Store ------------------------------------------------------------------------------------------

let store: HistoryStore | undefined;
let remoteRefresh = false;

/** A backend that opens IndexedDB on first use and falls back to memory when the browser refuses it. */
function lazyBackend(onMemoryOnly: () => void): HistoryBackend {
  let backend: Promise<HistoryBackend> | undefined;
  const get = () => backend ??= (typeof indexedDB === 'undefined'
    ? Promise.reject(new Error('no IndexedDB'))
    : openHistoryDb().then((db) => new IndexedDbBackend(db) as HistoryBackend))
    .catch(() => { onMemoryOnly(); return new MemoryBackend(); });
  return {
    list: async () => (await get()).list(),
    put: async (entry) => (await get()).put(entry),
    remove: async (ids) => (await get()).remove(ids),
    clear: async () => (await get()).clear(),
  };
}

/** The one history store of this page. Created on first use; nothing is opened before that. */
export function historyStore(): HistoryStore {
  if (store) return store;
  const created = new HistoryStore(lazyBackend(() => created.markMemoryOnly()), (id) => toolsById.has(id));
  store = created;
  if (typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel('torin-history');
    channel.onmessage = () => {
      remoteRefresh = true;
      void created.refresh().finally(() => { remoteRefresh = false; });
    };
    created.subscribe(() => { if (!remoteRefresh) channel.postMessage('changed'); });
  }
  return created;
}

// Restore ----------------------------------------------------------------------------------------

let pendingRestore: HistoryEntry | undefined;
const restoreListeners = new Set<(entry: HistoryEntry) => void>();

/** Asks the tool of `entry` to load it. The tool picks it up when it mounts, or at once if it is open. */
export function requestRestore(entry: HistoryEntry) {
  pendingRestore = entry;
  for (const listener of [...restoreListeners]) listener(entry);
}

/**
 * Lets a tool with tabs see a restore request for its tool before a tab takes it, so it can open the tab
 * whose `useToolHistory` accepts the entry. The request stays pending for that tab.
 */
export function useRestoreRequest(toolId: string, onRequest: (entry: HistoryEntry) => void) {
  const onRequestRef = useRef(onRequest);
  onRequestRef.current = onRequest;
  useEffect(() => {
    function peek(entry: HistoryEntry | undefined) {
      if (entry?.toolId === toolId && pendingRestore === entry) onRequestRef.current(entry);
    }
    peek(pendingRestore);
    restoreListeners.add(peek);
    return () => { restoreListeners.delete(peek); };
  }, [toolId]);
}

// Pending saves --------------------------------------------------------------------------------

const pendingFlushes = new Set<() => Promise<void>>();

/**
 * Saves every idle draft now instead of after the typing pause: before the app reloads for a new version,
 * and when the page is hidden or closed, so the last two seconds of typing are not lost.
 */
export async function flushPendingHistory(): Promise<void> {
  await Promise.all([...pendingFlushes].map((flush) => flush()));
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => { void flushPendingHistory(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flushPendingHistory();
  });
}

// Hook for tools ---------------------------------------------------------------------------------

export type Draft = Omit<HistoryDraft, 'toolId'>;

/**
 * History for one tool. `commit` saves now (Generate, Copy, an explicit primary action); `commitIdle`
 * saves after a typing pause and keeps one entry per editing session. Both do nothing while history is
 * off. `restore` receives an entry the user chose to load back from the History drawer.
 */
export function useToolHistory(toolId: string, { restore, accepts }: {
  restore?: (entry: HistoryEntry) => void;
  /** For a tool split into tabs that each keep history: whether this tab loads the entry. */
  accepts?: (entry: HistoryEntry) => boolean;
} = {}) {
  const { enabled } = useHistorySettings();
  const last = useRef<{ id?: string; at: number }>({ at: 0 });
  const idle = useRef<{ timer: ReturnType<typeof setTimeout>; draft: Draft } | undefined>(undefined);
  const restoreRef = useRef(restore);
  restoreRef.current = restore;
  const acceptsRef = useRef(accepts);
  acceptsRef.current = accepts;
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  function save(draft: Draft, session: boolean): Promise<void> {
    if (!enabledRef.current) return Promise.resolve();
    const replace = session && Date.now() - last.current.at < EDIT_SESSION_MS ? last.current.id : undefined;
    return historyStore().save({ ...draft, toolId }, replace).then((id) => {
      // Only idle saves open an editing session; an explicit save is never overwritten by later typing.
      if (id && session) last.current = { id, at: Date.now() };
    }, () => { /* Storage failure: history is best effort and never blocks the tool. */ });
  }

  function flush(): Promise<void> {
    const pending = idle.current;
    if (!pending) return Promise.resolve();
    clearTimeout(pending.timer);
    idle.current = undefined;
    return save(pending.draft, true);
  }
  const flushRef = useRef(flush);
  flushRef.current = flush;

  useEffect(() => {
    const run = () => flushRef.current();
    pendingFlushes.add(run);
    return () => { pendingFlushes.delete(run); };
  }, []);

  // Open the database as soon as history is on, so a save right before leaving the page is not lost to a slow first open.
  useEffect(() => { if (enabled) void historyStore().refresh().catch(() => {}); }, [enabled]);

  useEffect(() => {
    function take() {
      if (pendingRestore?.toolId !== toolId || acceptsRef.current?.(pendingRestore) === false) return;
      const entry = pendingRestore;
      pendingRestore = undefined;
      if (idle.current) { clearTimeout(idle.current.timer); idle.current = undefined; }
      last.current = { at: 0 };
      restoreRef.current?.(entry);
    }
    take();
    restoreListeners.add(take);
    return () => { restoreListeners.delete(take); void flush(); };
  }, [toolId]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    enabled,
    commit(draft: Draft) {
      if (idle.current) { clearTimeout(idle.current.timer); idle.current = undefined; }
      last.current = { at: 0 };
      void save(draft, false);
    },
    commitIdle(draft: Draft) {
      if (!enabledRef.current) return;
      if (idle.current) clearTimeout(idle.current.timer);
      idle.current = { draft, timer: setTimeout(() => void flush(), IDLE_SAVE_MS) };
    },
    /** Drops a pending idle save, for example when the input became invalid or was cleared. */
    cancelIdle() {
      if (idle.current) { clearTimeout(idle.current.timer); idle.current = undefined; }
    },
  };
}

/** Applies the saved URL options of an entry. `set` is useToolOptions' setter, which ignores values off the allow-list. */
export function restoreOptions<K extends string>(entry: HistoryEntry, set: (key: K, value: string) => void, keys: readonly K[]) {
  for (const key of keys) {
    const value = entry.options?.[key];
    if (typeof value === 'string') set(key, value);
  }
}

/**
 * Saves the current result once the user stops typing, as one entry per editing session, for tools that
 * update their result live. `draft` returns undefined when there is nothing worth keeping (empty, an error
 * or the example), which drops a pending save.
 */
export function useIdleHistory(history: ReturnType<typeof useToolHistory>, draft: () => Draft | undefined, deps: readonly unknown[]) {
  useEffect(() => {
    const next = draft();
    if (next) history.commitIdle(next);
    else history.cancelIdle();
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}
