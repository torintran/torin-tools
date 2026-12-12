import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  FIELD_LIMIT, HISTORY_BUDGET, HISTORY_LIMIT, HistoryStore, MemoryBackend, prune, toEntry, type HistoryEntry,
} from '../src/app/history/store.ts';
import {
  HISTORY_SETTINGS_KEY, LEGACY_ACTIVITY_KEY, readHistorySettings, removeLegacyActivity, writeHistorySettings,
} from '../src/app/history/settings.ts';

function fakeStorage() {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => { items.set(key, value); },
    removeItem: (key: string) => { items.delete(key); },
  };
}

function makeStore(known = (id: string) => id !== 'gone') {
  let clock = 1_000;
  let ids = 0;
  const backend = new MemoryBackend();
  const store = new HistoryStore(backend, known, () => 'id-' + ++ids, () => ++clock);
  return { store, backend };
}

test('history settings are off until the user answers, and the old activity key is removed', () => {
  const storage = fakeStorage();
  assert.deepEqual(readHistorySettings(storage), { enabled: false, asked: false });
  assert.deepEqual(readHistorySettings(undefined), { enabled: false, asked: false });
  writeHistorySettings(storage, false);
  assert.deepEqual(readHistorySettings(storage), { enabled: false, asked: true });
  writeHistorySettings(storage, true);
  assert.deepEqual(readHistorySettings(storage), { enabled: true, asked: true });
  storage.setItem(HISTORY_SETTINGS_KEY, '{"enabled":"yes"}');
  assert.deepEqual(readHistorySettings(storage), { enabled: false, asked: true });
  storage.setItem(HISTORY_SETTINGS_KEY, 'not json');
  assert.deepEqual(readHistorySettings(storage), { enabled: false, asked: false });
  storage.setItem(LEGACY_ACTIVITY_KEY, '[]');
  removeLegacyActivity(storage);
  assert.equal(storage.items.has(LEGACY_ACTIVITY_KEY), false);
});

test('every generated value is kept, including passwords and keys, with sizes measured in UTF-8', () => {
  const entry = toEntry({
    toolId: 'jwt', action: 'sign', input: '{"sub":"Đà Nẵng"}', output: 'eyJ.x.y',
    extra: { key: 'synthetic-secret', empty: '' }, options: { alg: 'HS256' },
  }, 'a', 5);
  assert.equal(entry.input, '{"sub":"Đà Nẵng"}');
  assert.deepEqual(entry.extra, { key: 'synthetic-secret' });
  assert.deepEqual(entry.options, { alg: 'HS256' });
  assert.equal(entry.omitted, undefined);
  assert.equal(entry.bytes, new TextEncoder().encode(JSON.stringify({ ...entry, bytes: 0 })).length);
});

test('a field over 32 KB is left out whole and listed, never cut', () => {
  const entry = toEntry({ toolId: 'json-formatter', action: 'format', input: 'x'.repeat(FIELD_LIMIT + 1), output: '{}' }, 'a', 5);
  assert.equal(entry.input, undefined);
  assert.equal(entry.output, '{}');
  assert.deepEqual(entry.omitted, ['input']);
  const multibyte = toEntry({ toolId: 't', action: 'a', input: 'đ'.repeat(FIELD_LIMIT / 2 + 1) }, 'b', 5);
  assert.deepEqual(multibyte.omitted, ['input']);
});

test('prune keeps the newest 100 entries within the 2 MB budget', () => {
  const entries: HistoryEntry[] = Array.from({ length: HISTORY_LIMIT + 5 }, (_, index) =>
    ({ id: 'e' + index, v: 1, toolId: 'uuid', action: 'generate', at: index + 1, bytes: 10 }));
  const { keep, drop } = prune(entries);
  assert.equal(keep.length, HISTORY_LIMIT);
  assert.equal(keep[0].id, 'e104');
  assert.deepEqual(drop.sort(), ['e0', 'e1', 'e2', 'e3', 'e4']);
  const big = [3, 2, 1].map((at) => ({ id: 'b' + at, v: 1 as const, toolId: 't', action: 'a', at, bytes: HISTORY_BUDGET / 2 }));
  assert.deepEqual(prune(big).keep.map(({ id }) => id), ['b3', 'b2']);
  // The newest entry always stays, even alone over budget.
  assert.deepEqual(prune([{ ...big[0], bytes: HISTORY_BUDGET * 2 }]).keep.length, 1);
});

test('the store saves newest first, skips exact repeats, updates an editing session and evicts FIFO', async () => {
  const { store, backend } = makeStore();
  const first = await store.save({ toolId: 'uuid', action: 'generate', output: 'one' });
  assert.equal(await store.save({ toolId: 'uuid', action: 'generate', output: 'one' }), first);
  const second = await store.save({ toolId: 'json-formatter', action: 'format', input: '{', output: '' });
  const replaced = await store.save({ toolId: 'json-formatter', action: 'format', input: '{}', output: '{}' }, second);
  assert.equal(replaced, second);
  assert.deepEqual(store.snapshot().entries.map(({ toolId, input }) => [toolId, input]), [['json-formatter', '{}'], ['uuid', undefined]]);
  for (let index = 0; index < HISTORY_LIMIT; index++) await store.save({ toolId: 'uuid', action: 'generate', output: String(index) });
  const { entries, bytes } = store.snapshot();
  assert.equal(entries.length, HISTORY_LIMIT);
  assert.equal((await backend.list()).length, HISTORY_LIMIT);
  assert.equal(entries[0].output, String(HISTORY_LIMIT - 1));
  assert.equal(bytes, entries.reduce((sum, entry) => sum + entry.bytes, 0));
  assert.equal(entries.some(({ id }) => id === first || id === second), false);
  // Saving content that already exists moves that entry to the top rather than adding a copy.
  const again = await store.save({ toolId: 'uuid', action: 'generate', output: '5' });
  assert.equal(store.snapshot().entries[0].id, again);
  assert.equal(store.snapshot().entries.filter(({ output }) => output === '5').length, 1);
});

test('the store deletes one entry, one tool or everything, and drops unknown or malformed records', async () => {
  const { store, backend } = makeStore();
  const a = await store.save({ toolId: 'uuid', action: 'generate', output: 'a' });
  await store.save({ toolId: 'json-formatter', action: 'format', input: '[]' });
  await store.save({ toolId: 'json-formatter', action: 'minify', input: '[1]' });
  await store.remove([a!]);
  assert.deepEqual(store.snapshot().entries.map(({ toolId }) => toolId), ['json-formatter', 'json-formatter']);
  await store.removeTool('json-formatter');
  assert.equal(store.snapshot().entries.length, 0);
  await backend.put({ id: 'x', v: 1, toolId: 'gone', action: 'a', at: 1, bytes: 1 });
  await backend.put({ id: 'y', v: 1, toolId: 'uuid', action: 'a', at: 'soon', bytes: 1 } as unknown as HistoryEntry);
  await store.save({ toolId: 'uuid', action: 'generate', output: 'b' });
  assert.deepEqual((await backend.list()).map(({ output }) => output), ['b']);
  assert.equal(await store.save({ toolId: 'gone', action: 'a', output: 'c' }), undefined);
  await store.clear();
  assert.deepEqual(await backend.list(), []);
  assert.equal(store.snapshot().ready, true);
});
