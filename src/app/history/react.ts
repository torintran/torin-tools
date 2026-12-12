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
const restoreListeners = new Set<() => void>();

/** Asks the tool of `entry` to load it. The tool picks it up when it mounts, or at once if it is open. */
export function requestRestore(entry: HistoryEntry) {
  pendingRestore = entry;
  for (const listener of restoreListeners) listener();
}

// Hook for tools ---------------------------------------------------------------------------------

type Draft = Omit<HistoryDraft, 'toolId'>;

/**
 * History for one tool. `commit` saves now (Generate, Copy, an explicit primary action); `commitIdle`
 * saves after a typing pause and keeps one entry per editing session. Both do nothing while history is
 * off. `restore` receives an entry the user chose to load back from the History drawer.
 */
export function useToolHistory(toolId: string, { restore }: { restore?: (entry: HistoryEntry) => void } = {}) {
  const { enabled } = useHistorySettings();
  const last = useRef<{ id?: string; at: number }>({ at: 0 });
  const idle = useRef<{ timer: ReturnType<typeof setTimeout>; draft: Draft } | undefined>(undefined);
  const restoreRef = useRef(restore);
  restoreRef.current = restore;
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  function save(draft: Draft, session: boolean) {
    if (!enabledRef.current) return;
    const replace = session && Date.now() - last.current.at < EDIT_SESSION_MS ? last.current.id : undefined;
    void historyStore().save({ ...draft, toolId }, replace).then((id) => {
      // Only idle saves open an editing session; an explicit save is never overwritten by later typing.
      if (id && session) last.current = { id, at: Date.now() };
    }, () => { /* Storage failure: history is best effort and never blocks the tool. */ });
  }

  function flush() {
    const pending = idle.current;
    if (!pending) return;
    clearTimeout(pending.timer);
    idle.current = undefined;
    save(pending.draft, true);
  }

  // Open the database as soon as history is on, so a save right before leaving the page is not lost to a slow first open.
  useEffect(() => { if (enabled) void historyStore().refresh().catch(() => {}); }, [enabled]);

  useEffect(() => {
    function take() {
      if (pendingRestore?.toolId !== toolId) return;
      const entry = pendingRestore;
      pendingRestore = undefined;
      if (idle.current) { clearTimeout(idle.current.timer); idle.current = undefined; }
      last.current = { at: 0 };
      restoreRef.current?.(entry);
    }
    take();
    restoreListeners.add(take);
    return () => { restoreListeners.delete(take); flush(); };
  }, [toolId]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    enabled,
    commit(draft: Draft) {
      if (idle.current) { clearTimeout(idle.current.timer); idle.current = undefined; }
      last.current = { at: 0 };
      save(draft, false);
    },
    commitIdle(draft: Draft) {
      if (!enabledRef.current) return;
      if (idle.current) clearTimeout(idle.current.timer);
      idle.current = { draft, timer: setTimeout(flush, IDLE_SAVE_MS) };
    },
    /** Drops a pending idle save, for example when the input became invalid or was cleared. */
    cancelIdle() {
      if (idle.current) { clearTimeout(idle.current.timer); idle.current = undefined; }
    },
  };
}
