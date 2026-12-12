import { expect, type Page } from '@playwright/test';

/** Waits until IndexedDB holds at least `count` history entries: saving is asynchronous, so a reload or navigation right after an action could otherwise beat it. */
export async function savedEntries(page: Page, count: number) {
  await expect.poll(() => page.evaluate(async () => !(await indexedDB.databases()).some(({ name }) => name === 'torin') ? 0 : new Promise<number>((resolve) => {
    // Opened only once the app has created it, so this check never creates an empty database.
    const open = indexedDB.open('torin');
    open.onerror = () => resolve(0);
    open.onsuccess = () => {
      const db = open.result;
      if (!db.objectStoreNames.contains('history')) { db.close(); resolve(0); return; }
      const request = db.transaction('history').objectStore('history').count();
      request.onsuccess = () => { db.close(); resolve(request.result); };
      request.onerror = () => { db.close(); resolve(0); };
    };
  }))).toBeGreaterThanOrEqual(count);
}
