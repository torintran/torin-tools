/**
 * Whether the user turned history on. Key `torin.history.v1` → {"enabled":true,"asked":true}.
 * No key means the user was never asked, and history stays off.
 */
export const HISTORY_SETTINGS_KEY = 'torin.history.v1';
/** The old opt-in activity log (tool ID + action only). Removed on start. */
export const LEGACY_ACTIVITY_KEY = 'torin.activity.v1';

export type HistorySettings = Readonly<{ enabled: boolean; asked: boolean }>;
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const defaultSettings: HistorySettings = { enabled: false, asked: false };

export function readHistorySettings(storage: Pick<Storage, 'getItem'> | undefined): HistorySettings {
  try {
    const raw = storage?.getItem(HISTORY_SETTINGS_KEY);
    if (!raw || raw.length > 256) return defaultSettings;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return defaultSettings;
    const { enabled } = value as Record<string, unknown>;
    return { enabled: enabled === true, asked: true };
  } catch {
    return defaultSettings;
  }
}

export function writeHistorySettings(storage: Store, enabled: boolean): HistorySettings {
  storage.setItem(HISTORY_SETTINGS_KEY, JSON.stringify({ enabled, asked: true }));
  return { enabled, asked: true };
}

export function removeLegacyActivity(storage: Store | undefined) {
  try { storage?.removeItem(LEGACY_ACTIVITY_KEY); } catch { /* Storage blocked: nothing to remove. */ }
}
