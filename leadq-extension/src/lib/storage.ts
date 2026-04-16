import type { StagedLead } from '../types';

// ── Storage keys ──────────────────────────────────────────────────────────────

/** All keys are namespaced to avoid collisions with other extensions. */
const KEYS = {
  STAGED_LEADS: 'leadq:staged_leads',
  AUTH_TOKEN: 'leadq:auth_token',
  SETTINGS: 'leadq:settings',
} as const;

// ── Private helpers ───────────────────────────────────────────────────────────

/**
 * Read a single key from `chrome.storage.local`.
 * Returns `null` when the key is absent or the Chrome runtime is unavailable
 * (e.g. unit-test environments running under jsdom).
 */
async function storageGet<T>(key: string): Promise<T | null> {
  try {
    const result = await chrome.storage.local.get(key);
    return (result[key] as T) ?? null;
  } catch {
    return null;
  }
}

/**
 * Write a single key/value pair to `chrome.storage.local`.
 * Silently no-ops when the Chrome runtime is unavailable.
 */
async function storageSet(key: string, value: unknown): Promise<void> {
  try {
    await chrome.storage.local.set({ [key]: value });
  } catch {}
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Persist the full staged-leads array, overwriting any previously saved list.
 *
 * @param leads - Array of {@link StagedLead} objects to save.
 */
export async function saveStagedLeads(leads: StagedLead[]): Promise<void> {
  await storageSet(KEYS.STAGED_LEADS, leads);
}

/**
 * Retrieve the persisted staged-leads array.
 * Returns an empty array when nothing has been saved yet.
 */
export async function getStagedLeads(): Promise<StagedLead[]> {
  return (await storageGet<StagedLead[]>(KEYS.STAGED_LEADS)) ?? [];
}

/**
 * Save the JWT returned by the backend on successful login.
 *
 * @param token - Raw JWT string (no "Bearer " prefix).
 */
export async function saveAuthToken(token: string): Promise<void> {
  await storageSet(KEYS.AUTH_TOKEN, token);
}

/**
 * Retrieve the saved JWT.
 * Returns `null` when the user is not authenticated or has never logged in.
 */
export async function getAuthToken(): Promise<string | null> {
  return storageGet<string>(KEYS.AUTH_TOKEN);
}

/**
 * Persist extension settings, shallow-merging with any previously saved value.
 * Callers can therefore do partial updates without clobbering unrelated keys.
 *
 * @param settings - Partial settings object to merge.
 *
 * @example
 * await saveSettings({ theme: 'dark' });           // { theme: 'dark' }
 * await saveSettings({ autoEnrich: true });         // { theme: 'dark', autoEnrich: true }
 */
export async function saveSettings(settings: object): Promise<void> {
  const current = (await storageGet<object>(KEYS.SETTINGS)) ?? {};
  await storageSet(KEYS.SETTINGS, { ...current, ...settings });
}

/**
 * Retrieve the saved settings object.
 * Returns an empty object `{}` when no settings have been saved yet.
 */
export async function getSettings(): Promise<object> {
  return (await storageGet<object>(KEYS.SETTINGS)) ?? {};
}

/**
 * Wipe all LeadQ-owned keys from `chrome.storage.local`.
 *
 * This removes only the three namespaced LeadQ keys and does **not** touch
 * the Zustand-persist `'leadq-store'` key (managed by the store separately)
 * or any keys owned by other extensions.
 */
export async function clearAll(): Promise<void> {
  try {
    await chrome.storage.local.remove(Object.values(KEYS));
  } catch {}
}
