const MEMORY_CACHE = new Map<string, { value: unknown; expiresAt: number }>();

/**
 * Lightweight client-side TTL cache backed by in-memory Map + sessionStorage.
 * Avoids redundant API fetches when navigating between dashboard modules.
 */
export function getClientCache<T>(key: string): T | null {
  const now = Date.now();
  const mem = MEMORY_CACHE.get(key);
  if (mem && mem.expiresAt > now) {
    return mem.value as T;
  }
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(`ra_cache:${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { value: T; expiresAt: number };
    if (parsed && parsed.expiresAt > now) {
      MEMORY_CACHE.set(key, parsed);
      return parsed.value;
    }
    window.sessionStorage.removeItem(`ra_cache:${key}`);
  } catch {
    // Ignore storage quota or JSON parse errors
  }
  return null;
}

export function setClientCache<T>(key: string, value: T, ttlMs = 2 * 60 * 1000): void {
  const entry = { value, expiresAt: Date.now() + ttlMs };
  MEMORY_CACHE.set(key, entry);
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(`ra_cache:${key}`, JSON.stringify(entry));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearClientCache(): void {
  MEMORY_CACHE.clear();
  if (typeof window === 'undefined') return;
  try {
    for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith('ra_cache:')) {
        window.sessionStorage.removeItem(k);
      }
    }
  } catch {
    // Ignore storage errors
  }
}
