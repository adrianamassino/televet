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

export type KeepOptions = { now?: () => number; failMs?: number; staleMs?: number; shared?: boolean };

/**
 * `shared`: the result is also kept in the data centre's cache (Cloudflare Cache API: free, no usage billing), so a server
 * instance that has just started does not read the database again: it takes what another instance read less than
 * `ttlMs + staleMs` ago. The value must survive JSON (no Date, no Map). Outside Cloudflare this does nothing.
 *
 * And an expired result is now served AT ONCE while the new one is read after the answer has left (waitUntil): nobody
 * waits for the database behind a click any more (Adriana, 29/12/2026: the buttons of the home page took seconds).
 * Without a Cloudflare request around (tests, local server) the read is awaited as before.
 */
type EdgeCache = { match(r: Request): Promise<Response | undefined>; put(r: Request, x: Response): Promise<void> };
const edge = (): EdgeCache | null => (globalThis as unknown as { caches?: { default?: EdgeCache } }).caches?.default ?? null;
const edgeUrl = (key: string) => new Request(`https://kept.televet.internal/v1/${encodeURIComponent(key)}`);
async function edgeGet(key: string): Promise<{ at: number; value: unknown } | null> {
  try {
    const c = edge(); if (!c) return null;
    const r = await Promise.race([c.match(edgeUrl(key)), new Promise<undefined>((ok) => setTimeout(() => ok(undefined), 400))]);
    if (!r) return null;
    const j = (await r.json()) as { at?: number; value?: unknown };
    return typeof j.at === "number" ? { at: j.at, value: j.value } : null;
  } catch { return null; }
}
async function edgePut(key: string, at: number, value: unknown, lifeMs: number): Promise<void> {
  try {
    const c = edge(); if (!c) return;
    await c.put(edgeUrl(key), new Response(JSON.stringify({ at, value }), { headers: { "content-type": "application/json", "cache-control": `public, max-age=${Math.max(60, Math.ceil(lifeMs / 1000))}` } }));
  } catch { /* the cache is a comfort, never a need */ }
}
/** Lets a promise finish after the answer has left. Null when there is no Cloudflare request around. */
async function afterAnswer(): Promise<((p: Promise<unknown>) => void) | null> {
  if (!edge()) return null;
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const ctx = getCloudflareContext().ctx as { waitUntil?: (p: Promise<unknown>) => void } | undefined;
    return ctx?.waitUntil ? (p) => ctx.waitUntil!(p) : null;
  } catch { return null; }
}

export async function kept<T>(key: string, ttlMs: number, read: () => Promise<T>, nowOrOptions: (() => number) | KeepOptions = Date.now, failMsArg = 30_000): Promise<T> {
  const o: KeepOptions = typeof nowOrOptions === "function" ? { now: nowOrOptions, failMs: failMsArg } : nowOrOptions;
  const now = o.now ?? Date.now, failMs = o.failMs ?? failMsArg, staleMs = o.staleMs ?? 0;
  let hit = KEPT.get(key); const t = now();
  if (hit && t - hit.at < ttlMs) return hit.value as T;
  if (o.shared) {                                       // another instance may have read it a moment ago
    const far = await edgeGet(key);
    if (far && (!hit || far.at > hit.at) && t - far.at < ttlMs + staleMs) { KEPT.set(key, far); hit = far; if (t - far.at < ttlMs) return far.value as T; }
  }
  const stale = hit && t - hit.at < ttlMs + staleMs ? hit : null;
  const bad = FAILED.get(key);
  if (bad && t - bad.at < failMs) { if (stale) return stale.value as T; throw bad.error; }
  if (stale) {                                          // somebody is already reading the new value: the last one will do
    const started = REFRESHING.get(key);
    if (started !== undefined && t - started < REFRESH_GIVES_UP_MS) return stale.value as T;
  }
  REFRESHING.set(key, t);
  const refresh = async (): Promise<T> => {
    try {
      const value = await read();
      if (KEPT.size >= MAX_KEYS && !KEPT.has(key)) for (const k of [...KEPT.keys()].slice(0, MAX_KEYS / 2)) KEPT.delete(k);   // never grows without bound
      const at = now();
      KEPT.set(key, { at, value }); FAILED.delete(key);
      if (o.shared) await edgePut(key, at, value, ttlMs + staleMs);
      return value;
    } catch (error) {
      FAILED.set(key, { at: now(), error });
      throw error;
    } finally { REFRESHING.delete(key); }
  };
  if (stale) {
    const later = await afterAnswer();
    if (later) { later(refresh().catch(() => undefined)); return stale.value as T; }   // served at once, renewed behind
  }
  try { return await refresh(); }
  catch (error) { if (stale) return stale.value as T; throw error; }
}

/** For tests. */
export function forgetKept(): void { KEPT.clear(); FAILED.clear(); REFRESHING.clear(); }
