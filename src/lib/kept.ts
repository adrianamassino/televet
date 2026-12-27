/**
 * Keeps the result of a slow read that rarely changes (towns of a country, sitemap rows) in this server instance for
 * a while. It needs no shared store, so it behaves the same on any host: each running instance reads at most once per
 * `ttlMs`. Only finished results are kept, never a pending promise (on Cloudflare Workers a promise started by one
 * request cannot be awaited by another).
 *
 * A failed read is never kept as a result: the next call tries again. But while the database does not answer, each
 * try takes several seconds before giving up, so the failure itself is remembered for `failMs` (half a minute): during
 * that time callers get the same error at once instead of making every page wait.
 */
const KEPT = new Map<string, { at: number; value: unknown }>();
const FAILED = new Map<string, { at: number; error: unknown }>();

export async function kept<T>(key: string, ttlMs: number, read: () => Promise<T>, now: () => number = Date.now, failMs = 30_000): Promise<T> {
  const hit = KEPT.get(key);
  if (hit && now() - hit.at < ttlMs) return hit.value as T;
  const bad = FAILED.get(key);
  if (bad && now() - bad.at < failMs) throw bad.error;
  try {
    const value = await read();
    KEPT.set(key, { at: now(), value }); FAILED.delete(key);
    return value;
  } catch (error) {
    FAILED.set(key, { at: now(), error });
    throw error;
  }
}

/** For tests. */
export function forgetKept(): void { KEPT.clear(); FAILED.clear(); }
