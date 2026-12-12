/**
 * Local tool history: what the user generated or converted, kept only in this browser and only after
 * they opt in (see settings.ts). Nothing here touches the network. The store is pure so Node tests can
 * drive it with MemoryBackend; the browser uses IndexedDbBackend (indexeddb.ts).
 */
export const HISTORY_LIMIT = 100;
/** Total size budget for all entries, in UTF-8 bytes. */
export const HISTORY_BUDGET = 2 * 1024 * 1024;
/** Largest text field kept per entry. Larger fields are left out and listed in `omitted`. */
export const FIELD_LIMIT = 32 * 1024;

export type HistoryDraft = {
  toolId: string;
  /** Key of the tool's `actions`, for example 'format' or 'generate'. */
  action: string;
  input?: string;
  output?: string;
  /** Other named text fields a tool needs to restore, such as a regex replacement or a JWT key. */
  extra?: Readonly<Record<string, string>>;
  /** The tool's URL options (already whitelisted by useToolOptions). */
  options?: Readonly<Record<string, string>>;
};

export type HistoryEntry = HistoryDraft & {
  id: string;
  v: 1;
  at: number;
  /** Fields left out because they were over FIELD_LIMIT: 'input', 'output' or 'extra.<name>'. */
  omitted?: string[];
  /** UTF-8 size of the stored entry. */
  bytes: number;
};

export interface HistoryBackend {
  list(): Promise<HistoryEntry[]>;
  put(entry: HistoryEntry): Promise<void>;
  remove(ids: readonly string[]): Promise<void>;
  clear(): Promise<void>;
}

export class MemoryBackend implements HistoryBackend {
  private entries = new Map<string, HistoryEntry>();
  async list() { return [...this.entries.values()]; }
  async put(entry: HistoryEntry) { this.entries.set(entry.id, entry); }
  async remove(ids: readonly string[]) { for (const id of ids) this.entries.delete(id); }
  async clear() { this.entries.clear(); }
}

const encoder = new TextEncoder();
export const byteLength = (value: string) => encoder.encode(value).length;

/** Builds a stored entry: drops oversized fields, measures the result. Returns undefined when nothing is left to keep. */
export function toEntry(draft: HistoryDraft, id: string, at: number): HistoryEntry {
  const omitted: string[] = [];
  const keep = (name: string, value: string | undefined) => {
    if (value === undefined || value === '') return undefined;
    if (byteLength(value) > FIELD_LIMIT) { omitted.push(name); return undefined; }
    return value;
  };
  const entry: HistoryEntry = { id, v: 1, toolId: draft.toolId, action: draft.action, at, bytes: 0 };
  const input = keep('input', draft.input);
  const output = keep('output', draft.output);
  if (input !== undefined) entry.input = input;
  if (output !== undefined) entry.output = output;
  if (draft.extra) {
    const extra: Record<string, string> = {};
    for (const [name, value] of Object.entries(draft.extra)) {
      const kept = keep('extra.' + name, value);
      if (kept !== undefined) extra[name] = kept;
    }
    if (Object.keys(extra).length) entry.extra = extra;
  }
  if (draft.options && Object.keys(draft.options).length) entry.options = { ...draft.options };
  if (omitted.length) entry.omitted = omitted;
  entry.bytes = byteLength(JSON.stringify(entry));
  return entry;
}

function sameContent(a: HistoryDraft, b: HistoryDraft) {
  const json = (value: unknown) => JSON.stringify(value ?? null, (_key, inner) =>
    inner && typeof inner === 'object' && !Array.isArray(inner)
      ? Object.fromEntries(Object.entries(inner).sort(([x], [y]) => x.localeCompare(y)))
      : inner);
  return a.toolId === b.toolId && a.action === b.action && (a.input ?? '') === (b.input ?? '') &&
    (a.output ?? '') === (b.output ?? '') && json(a.extra) === json(b.extra) && json(a.options) === json(b.options);
}

/** Newest first, then within HISTORY_LIMIT and HISTORY_BUDGET. Returns the entries to keep and the ids to drop. */
export function prune(entries: readonly HistoryEntry[]) {
  const sorted = [...entries].sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1));
  const keep: HistoryEntry[] = [];
  const drop: string[] = [];
  let total = 0;
  for (const entry of sorted) {
    const fits = keep.length < HISTORY_LIMIT && (keep.length === 0 || total + entry.bytes <= HISTORY_BUDGET);
    if (fits) { keep.push(entry); total += entry.bytes; } else drop.push(entry.id);
  }
  return { keep, drop };
}

export function isEntry(value: unknown): value is HistoryEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  const text = (field: unknown) => field === undefined || typeof field === 'string';
  const record = (field: unknown) => field === undefined || (Boolean(field) && typeof field === 'object' &&
    Object.values(field as object).every((inner) => typeof inner === 'string'));
  return entry.v === 1 && typeof entry.id === 'string' && typeof entry.toolId === 'string' &&
    typeof entry.action === 'string' && Number.isSafeInteger(entry.at) && Number.isSafeInteger(entry.bytes) &&
    text(entry.input) && text(entry.output) && record(entry.extra) && record(entry.options);
}

export type HistorySnapshot = Readonly<{
  entries: readonly HistoryEntry[];
  /** Sum of entry sizes in bytes. */
  bytes: number;
  /** False when the browser refused IndexedDB and history lives only in this tab's memory. */
  persistent: boolean;
  ready: boolean;
}>;

/**
 * History with its limits applied on every write. `known` filters out entries of tools that no longer
 * exist. All writes go through a queue so concurrent saves cannot interleave.
 */
export class HistoryStore {
  private snapshotValue: HistorySnapshot = { entries: [], bytes: 0, persistent: true, ready: false };
  private listeners = new Set<() => void>();
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private backend: HistoryBackend,
    private known: (toolId: string) => boolean = () => true,
    private newId: () => string = () => crypto.randomUUID(),
    private now: () => number = Date.now,
    persistent = true,
  ) {
    this.snapshotValue = { ...this.snapshotValue, persistent };
  }

  snapshot(): HistorySnapshot { return this.snapshotValue; }

  /** Called when IndexedDB turned out to be unavailable and the backend fell back to memory. */
  markMemoryOnly() {
    this.snapshotValue = { ...this.snapshotValue, persistent: false };
    for (const listener of this.listeners) listener();
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  private publish(entries: readonly HistoryEntry[]) {
    this.snapshotValue = {
      ...this.snapshotValue,
      entries,
      bytes: entries.reduce((sum, entry) => sum + entry.bytes, 0),
      ready: true,
    };
    for (const listener of this.listeners) listener();
  }

  private run<T>(task: () => Promise<T>): Promise<T> {
    const next = this.queue.then(task, task);
    this.queue = next.catch(() => undefined);
    return next;
  }

  private async readAll() {
    const all = await this.backend.list();
    const valid = all.filter((entry) => isEntry(entry) && this.known(entry.toolId));
    const invalid = all.filter((entry) => !valid.includes(entry)).map((entry) => (entry as { id?: unknown }).id)
      .filter((id): id is string => typeof id === 'string');
    const { keep, drop } = prune(valid);
    if (invalid.length || drop.length) await this.backend.remove([...invalid, ...drop]);
    return keep;
  }

  /** Reads the backend again, for the first load and when another tab changed it. */
  refresh() { return this.run(async () => { this.publish(await this.readAll()); }); }

  /**
   * Saves a draft as the newest entry. With `replace`, updates that entry instead (keeping its id) so an
   * editing session stays one entry. Content identical to an earlier entry moves that entry to the top.
   * Resolves to the id of the entry that holds the draft.
   */
  save(draft: HistoryDraft, replace?: string): Promise<string | undefined> {
    return this.run(async () => {
      if (!this.known(draft.toolId)) return undefined;
      const current = await this.readAll();
      const newest = current.find((entry) => entry.toolId === draft.toolId);
      if (newest && sameContent(newest, draft)) { this.publish(current); return newest.id; }
      // The same content saved earlier (for example a restored item) moves to the top instead of repeating.
      const earlier = current.find((entry) => sameContent(entry, draft));
      const id = earlier ? earlier.id : replace && current.some((entry) => entry.id === replace) ? replace : this.newId();
      const entry = toEntry(draft, id, this.now());
      await this.backend.put(entry);
      const { keep, drop } = prune([entry, ...current.filter((item) => item.id !== id)]);
      if (drop.length) await this.backend.remove(drop);
      this.publish(keep);
      return id;
    });
  }

  remove(ids: readonly string[]) {
    return this.run(async () => {
      await this.backend.remove(ids);
      this.publish(this.snapshotValue.entries.filter((entry) => !ids.includes(entry.id)));
    });
  }

  removeTool(toolId: string) {
    return this.remove(this.snapshotValue.entries.filter((entry) => entry.toolId === toolId).map((entry) => entry.id));
  }

  clear() {
    return this.run(async () => { await this.backend.clear(); this.publish([]); });
  }
}
