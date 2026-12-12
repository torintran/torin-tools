import type { HistoryBackend, HistoryEntry } from './store.ts';

const DB_NAME = 'torin';
const STORE = 'history';

function request<T>(req: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Opens `torin` › `history` (keyPath `id`, index `at`). Rejects when the browser blocks IndexedDB. */
export function openHistoryDb(factory: IDBFactory = indexedDB): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = factory.open(DB_NAME, 1);
    open.onupgradeneeded = () => {
      const store = open.result.createObjectStore(STORE, { keyPath: 'id' });
      store.createIndex('at', 'at');
    };
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
    open.onblocked = () => reject(new Error('IndexedDB upgrade blocked'));
  });
}

export class IndexedDbBackend implements HistoryBackend {
  constructor(private db: IDBDatabase) {}

  private async write(change: (store: IDBObjectStore) => void) {
    const tx = this.db.transaction(STORE, 'readwrite');
    change(tx.objectStore(STORE));
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  async list(): Promise<HistoryEntry[]> {
    return request(this.db.transaction(STORE).objectStore(STORE).getAll()) as Promise<HistoryEntry[]>;
  }

  put(entry: HistoryEntry) { return this.write((store) => { store.put(entry); }); }

  remove(ids: readonly string[]) {
    if (!ids.length) return Promise.resolve();
    return this.write((store) => { for (const id of ids) store.delete(id); });
  }

  clear() { return this.write((store) => { store.clear(); }); }
}
