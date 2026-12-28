/**
 * A small stand-in for the database, for tests: tables in memory and the few operations the CRM uses
 * (select with eq / neq / in / is, order, limit, single; insert with the unique provider id of a message; update).
 */
export type Row = Record<string, unknown>;
export function memory(seed: Record<string, Row[]> = {}) {
  const tables: Record<string, Row[]> = { crm_contacts: [], crm_messages: [], crm_events: [], crm_sends: [], crm_campaigns: [], ...seed };
  let n = 0;
  const from = (t: string) => {
    const rows = (tables[t] ??= []);
    const q: { f: ((r: Row) => boolean)[]; lim: number; ord: [string, boolean] | null; op: "select" | "insert" | "update"; payload: Row[]; patch: Row; one: "single" | "maybe" | null } = { f: [], lim: 1000, ord: null, op: "select", payload: [], patch: {}, one: null };
    const run = () => {
      if (q.op === "insert") {
        for (const r of q.payload) if (t === "crm_messages" && r.provider_id && rows.some((x) => x.provider_id === r.provider_id)) return { data: null, error: { message: 'duplicate key value violates unique constraint "crm_messages_provider_id_key"' } };
        const made = q.payload.map((r) => ({ id: `${t}-${++n}`, created_at: new Date(1767000000000 + n * 1000).toISOString(), ...r }));
        rows.push(...made);
        return { data: q.one ? made[0] : made, error: null };
      }
      let hit = rows.filter((r) => q.f.every((f) => f(r)));
      if (q.op === "update") { for (const r of hit) Object.assign(r, q.patch); return { data: hit, error: null }; }
      if (q.ord) { const [k, asc] = q.ord; hit = [...hit].sort((a, b) => (String(a[k]) < String(b[k]) ? -1 : 1) * (asc ? 1 : -1)); }
      hit = hit.slice(0, q.lim).map((r) => (t === "crm_sends" ? { ...r, crm_campaigns: tables.crm_campaigns.find((k) => k.id === r.campaign_id) ?? null } : r));
      return { data: q.one ? hit[0] ?? null : hit, error: null };
    };
    const api: Record<string, unknown> = {
      select: () => api, limit: (k: number) => { q.lim = k; return api; }, order: (k: string, o?: { ascending?: boolean }) => { q.ord = [k, o?.ascending !== false]; return api; },
      eq: (k: string, v: unknown) => { q.f.push((r) => r[k] === v); return api; }, neq: (k: string, v: unknown) => { q.f.push((r) => r[k] !== v); return api; },
      in: (k: string, v: unknown[]) => { q.f.push((r) => v.includes(r[k])); return api; }, is: (k: string, v: unknown) => { q.f.push((r) => (r[k] ?? null) === v); return api; },
      insert: (r: Row | Row[]) => { q.op = "insert"; q.payload = Array.isArray(r) ? r : [r]; return api; }, update: (p: Row) => { q.op = "update"; q.patch = p; return api; },
      single: () => { q.one = "single"; return Promise.resolve(run()); }, maybeSingle: () => { q.one = "maybe"; return Promise.resolve(run()); },
      then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(run()).then(ok, ko),
    };
    return api;
  };
  return { db: { from } as never, tables };
}
