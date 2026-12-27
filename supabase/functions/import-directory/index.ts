// SOURCE OF THE SUPABASE FUNCTION "import-directory" (kept here for the record: the function runs on Supabase, not on the site).
// Deployed on Supabase: version 6, WITHOUT the line marked "same rule as slugify()" below. This file adds that rule
// (ł → l, ß → ss), so that a town met for the first time by a later load gets the same address as on the site.
// Until it is deployed (verify_jwt stays off: the function checks the caller itself, see jwtVerify below), a load of
// Poland, Germany or Austria can create a second row in `cities` for a town with ł or ß; the pages do not use those rows.
// Loads a clinic list prepared by the GitHub workflows (France: SIRENE; other countries and France complement: OpenStreetMap)
// into directory_listings, then links each listing to its city. Only the Televet GitHub repository can call it
// (GitHub Actions OIDC token). ?cc=fr|it|es|ar|osm-fr… picks data/directory-<cc>.json on the directory-data branch.
// A complement file (osm-xx) skips clinics already listed from another source: same place (< 50 m), or close by (< 200 m) with a similar name.
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5.9.6";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const JWKS = createRemoteJWKSet(new URL("https://token.actions.githubusercontent.com/.well-known/jwks"));
const PLAIN: Record<string, string> = { "\u0142": "l", "\u00df": "ss", "\u00f8": "o", "\u0111": "d", "\u0131": "i" }; // same rule as slugify() in the site's code (src/lib/seo.ts): Wroc\u0142aw -> wroclaw, Gie\u00dfen -> giessen
const slugify = (x: string) => x.toLowerCase().replace(/[\u0142\u00df\u00f8\u0111\u0131]/g, (c) => PLAIN[c]).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const STOP = new Set(["clinique", "veterinaire", "cabinet", "veterinaires", "centre", "hopital", "du", "de", "des", "la", "le", "les", "et", "d", "l", "selarl", "sas", "sarl", "scp", "dr", "docteur", "clinica", "veterinaria", "veterinario", "ambulatorio", "studio"]);
const words = (x: string) => new Set(slugify(x).split("-").filter((w) => w.length > 2 && !STOP.has(w)));
const km = (a: number, b: number, c: number, d: number) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };

Deno.serve(async (req) => {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  try {
    const { payload } = await jwtVerify(token, JWKS, { issuer: "https://token.actions.githubusercontent.com", audience: "televet-cron" });
    if (payload.repository !== "adrianamassino/televet") throw new Error("repo");
  } catch {
    return new Response("unauthorized", { status: 401 });
  }
  const cc = (new URL(req.url).searchParams.get("cc") ?? "fr").toLowerCase();
  if (!/^(osm-)?[a-z]{2}$/.test(cc)) return new Response("bad cc", { status: 400 });
  const country = cc.slice(-2).toUpperCase(), complement = cc.startsWith("osm-");
  const res = await fetch(`https://raw.githubusercontent.com/adrianamassino/televet/directory-data/data/directory-${cc}.json`);
  if (!res.ok) return Response.json({ cc, error: `no data file (${res.status})` }, { status: 404 });
  let rows = (await res.json()) as Record<string, unknown>[];
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  let skipped = 0;
  if (complement) {
    const have: { name: string; lat: number; lng: number }[] = [];
    for (let f = 0; ; f += 1000) {
      const { data } = await db.from("directory_listings").select("name, lat, lng").eq("country", country).neq("source", "osm").not("lat", "is", null).order("id").range(f, f + 999);
      have.push(...((data ?? []) as typeof have));
      if (!data || data.length < 1000) break;
    }
    const grid = new Map<string, typeof have>();
    for (const h of have) { const k = `${Math.floor(h.lat * 100)}:${Math.floor(h.lng * 100)}`; if (!grid.has(k)) grid.set(k, []); grid.get(k)!.push(h); }
    rows = rows.filter((r) => {
      const lat = r.lat as number | null, lng = r.lng as number | null;
      if (lat == null || lng == null) return true;
      const w = words(String(r.name));
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const h of grid.get(`${Math.floor(lat * 100) + i}:${Math.floor(lng * 100) + j}`) ?? []) {
        const d = km(lat, lng, h.lat, h.lng);
        const hw = words(h.name), common = [...w].filter((x) => hw.has(x)).length;
        if (d < 0.05 || (d < 0.2 && (common > 0 || !w.size))) { skipped++; return false; }
      }
      return true;
    });
  }

  const seen = new Set<string>();
  for (const r of rows) { let s = String(r.slug); if (seen.has(s)) s = `${r.slug}-${String(r.source_ref).replace(/\D/g, "").slice(-6)}`; seen.add(s); r.slug = s; }

  const cityRows = new Map<string, { country: string; slug: string; name: string; lat: unknown; lng: unknown }>();
  for (const r of rows) {
    const name = (r.city as string | null)?.trim(); if (!name) continue;
    const slug = slugify(name); if (!slug) continue;
    if (!cityRows.has(slug)) cityRows.set(slug, { country, slug, name, lat: r.lat ?? null, lng: r.lng ?? null });
  }
  const list = [...cityRows.values()];
  for (let i = 0; i < list.length; i += 500) await db.from("cities").upsert(list.slice(i, i + 500), { onConflict: "country,slug", ignoreDuplicates: true });
  const ids = new Map<string, string>();
  for (let i = 0; i < list.length; i += 300) {
    const { data } = await db.from("cities").select("id, slug").eq("country", country).in("slug", list.slice(i, i + 300).map((c) => c.slug));
    for (const c of data ?? []) ids.set(c.slug, c.id);
  }
  for (const r of rows) { const n = (r.city as string | null)?.trim(); r.city_id = n ? ids.get(slugify(n)) ?? null : null; }

  let written = 0; const errors: string[] = [];
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from("directory_listings").upsert(rows.slice(i, i + 500), { onConflict: "source,source_ref", ignoreDuplicates: true });
    if (error) errors.push(`${i}: ${error.message}`); else written += Math.min(500, rows.length - i);
  }
  const { count } = await db.from("directory_listings").select("id", { count: "exact", head: true }).eq("country", country);
  return Response.json({ cc, received: rows.length + skipped, skipped_as_duplicates: skipped, written, cities: list.length, in_table_for_country: count, errors: errors.slice(0, 5) });
});

