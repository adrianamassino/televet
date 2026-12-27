/**
 * Keeps the result of a slow read that rarely changes (towns of a country, sitemap rows) in this server instance for
 * a while. It needs no shared store, so it behaves the same on any host: each running instance reads at most once per
 * `ttlMs`. Only finished results are kept, never a pending promise (on Cloudflare Workers a promise started by one
 * request cannot be awaited by another), and a failed read is not kept, so the next call tries again.
 */
const KEPT = new Map<string, { at: number; value: unknown }>();

export async function kept<T>(key: string, ttlMs: number, read: () => Promise<T>, now: () => number = Date.now): Promise<T> {
  const hit = KEPT.get(key);
  if (hit && now() - hit.at < ttlMs) return hit.value as T;
  const value = await read();
  KEPT.set(key, { at: now(), value });
  return value;
}

/** For tests. */
export function forgetKept(): void { KEPT.clear(); }
