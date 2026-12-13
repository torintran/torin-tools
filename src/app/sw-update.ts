import { useSyncExternalStore } from 'react';
import { flushPendingHistory } from './history/react.ts';
import { assetUrl } from './router.ts';
import { parseVersion } from './updates.tsx';

/** How often an open tab asks the server for a newer service worker, on top of each start and each return to the tab. */
export const UPDATE_CHECK_MS = 60 * 60_000;
/** Longest wait for history to save before reloading anyway. */
const FLUSH_TIMEOUT_MS = 1_500;
/** Longest wait for the new worker to take over before reloading anyway. */
const TAKEOVER_TIMEOUT_MS = 4_000;

export type UpdateState = { ready: false } | { ready: true; version?: string };

let state: UpdateState = { ready: false };
let waiting: ServiceWorker | undefined;
let applying = false;
const listeners = new Set<() => void>();

function setState(next: UpdateState) {
  state = next;
  for (const listener of listeners) listener();
}

/** Reads the deployed version (version.json is never cached by the server or the service worker). */
async function deployedVersion() {
  try {
    const response = await fetch(assetUrl('version.json'), {
      credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
    });
    const version = parseVersion((await response.json())?.version);
    return version?.join('.');
  } catch {
    return undefined;
  }
}

async function markReady() {
  if (state.ready) return;
  setState({ ready: true });
  const version = await deployedVersion();
  if (version && state.ready) setState({ ready: true, version });
}

/**
 * Registers the service worker and watches for a new deploy. A new worker installs in the background and
 * waits; the page then offers a reload instead of switching under the user, so nothing typed is lost.
 */
export function registerServiceWorker(url: string, scope: string) {
  const container = navigator.serviceWorker;
  let controlled = Boolean(container.controller);
  container.addEventListener('controllerchange', () => {
    if (applying) { location.reload(); return; }
    // Another tab applied the update: this page still runs the old code, so offer the reload here too.
    if (controlled) void markReady();
    controlled = true;
  });

  void container.register(url, { scope }).then((registration) => {
    const check = () => {
      // Without a controller this is the first install, not an update: the page is already current.
      if (registration.waiting && container.controller) {
        waiting = registration.waiting;
        void markReady();
      }
    };
    check();
    registration.addEventListener('updatefound', () => {
      registration.installing?.addEventListener('statechange', check);
    });
    const update = () => { if (navigator.onLine !== false) void registration.update().catch(() => {}); };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') update(); });
    setInterval(update, UPDATE_CHECK_MS);
  }).catch(() => {});
}

/** Saves pending history, lets the new service worker take over and reloads once it has. */
export async function applyUpdate() {
  if (applying) return;
  applying = true;
  await Promise.race([
    flushPendingHistory().catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, FLUSH_TIMEOUT_MS)),
  ]);
  if (waiting && waiting.state !== 'redundant' && waiting.state !== 'activated') {
    waiting.postMessage({ type: 'skip-waiting' });
    setTimeout(() => location.reload(), TAKEOVER_TIMEOUT_MS);
  } else {
    location.reload();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useUpdateState(): UpdateState {
  return useSyncExternalStore(subscribe, () => state, () => state);
}
