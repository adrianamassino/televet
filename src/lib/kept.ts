/**
 * Keeps the result of a slow read that rarely changes (towns of a country, sitemap rows, the vets of a country and
 * their next free times) in this server instance for a while. It needs no shared store, so it behaves the same on any
 * host: each running instance reads at most once per `ttlMs`. Only finished results are kept, never a pending promise
 * (on Cloudflare Workers a promise started by one request cannot be awaited by another).
 *
 * A failed read is never kept as a result: the next call tries again. But while the database does not answer, each
 * try takes several seconds before giving up, so the failure itself is remembered for `failMs` (half a minute): during
 * that time callers get the same error at once instead of making every page wait.
 *
 * With `staleMs`, a result that has just expired keeps being served for that long while ONE request reads the new
 * one, and it is served instead of an error when the read fails. That is what lets a page survive a wave of
 * requests or a database that stops answering (27/12/2026: a crawler asked for the search page 36,000 times in an
 * hour, every request read the database fifty times, and the database went down).
 */
const KEPT = new Map<string, { at: number; value: unknown }>();
const FAILED = new Map<string, { at: number; error: unknown }>();
const REFRESHING = new Map<string, number>();
const MAX_KEYS = 3000, REFRESH_GIVES_UP_MS = 20_000;

export type KeepOptions = { now?: () => number; failMs?: number; staleMs?: number };

export async function kept<T>(key: string, ttlMs: number, read: () => Promise<T>, nowOrOptions: (() => number) | KeepOptions = Date.now, failMsArg = 30_000): Promise<T> {
  const o: KeepOptions = typeof nowOrOptions === "function" ? { now: nowOrOptions, failMs: failMsArg } : nowOrOptions;
  const now = o.now ?? Date.now, failMs = o.failMs ?? failMsArg, staleMs = o.staleMs ?? 0;
  const hit = KEPT.get(key), t = now();
  if (hit && t - hit.at < ttlMs) return hit.value as T;
  const stale = hit && t - hit.at < ttlMs + staleMs ? hit : null;
  const bad = FAILED.get(key);
  if (bad && t - bad.at < failMs) { if (stale) return stale.value as T; throw bad.error; }
  if (stale) {                                          // somebody is already reading the new value: the last one will do
    const started = REFRESHING.get(key);
    if (started !== undefined && t - started < REFRESH_GIVES_UP_MS) return stale.value as T;
  }
  REFRESHING.set(key, t);
  try {
    const value = await read();
    if (KEPT.size >= MAX_KEYS && !KEPT.has(key)) for (const k of [...KEPT.keys()].slice(0, MAX_KEYS / 2)) KEPT.delete(k);   // never grows without bound
    KEPT.set(key, { at: now(), value }); FAILED.delete(key);
    return value;
  } catch (error) {
    FAILED.set(key, { at: now(), error });
    if (stale) return stale.value as T;
    throw error;
  } finally { REFRESHING.delete(key); }
}

/** For tests. */
export function forgetKept(): void { KEPT.clear(); FAILED.clear(); REFRESHING.clear(); }
