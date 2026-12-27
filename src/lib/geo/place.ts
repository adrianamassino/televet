import REGIONS from "./regions.json";
import SHAPES from "./shapes.json";
import { slugify } from "../seo";

/**
 * Where a clinic is: the areas of every country and the towns of the directory. Nothing here reads a database or needs the
 * server: the same code places the clinics when the site is built (scripts/build-country-towns.ts) and, if that list is
 * missing, while the site runs (regions.ts).
 */
/** First-level areas of every country (provinces, states, cantons, departments…) and their towns.
 *  Source: Natural Earth (public domain). A clinic is placed in an area from its coordinates. */
export type Region = { code: string; slug: string; name: string; names?: Record<string, string>; cities: string[] };
const R = REGIONS as unknown as Record<string, Region[]>;
const S = SHAPES as unknown as Record<string, Record<string, number[][][]>>;

export const regionsOf = (cc: string): Region[] => R[cc.toUpperCase()] ?? [];

const inRing = (x: number, y: number, r: number[][]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const BOX = new Map<string, [number, number, number, number]>();
const box = (k: string, rings: number[][][]) => { let b = BOX.get(k); if (!b) { b = [Infinity, Infinity, -Infinity, -Infinity]; for (const r of rings) for (const [x, y] of r) { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; } BOX.set(k, b); } return b; };
/** Area code of a point, or the nearest area when the point falls just outside the simplified outline (coast, border). */
export function regionOfPoint(cc: string, lat: number, lng: number): string | null {
  const shapes = S[cc]; if (!shapes) return null;
  let best: string | null = null, bd = 0.15 ** 2; // tolerance ≈ 15 km
  for (const code of Object.keys(shapes)) { const b = box(`${cc}|${code}`, shapes[code]);
    if (lng < b[0] - 0.15 || lng > b[2] + 0.15 || lat < b[1] - 0.15 || lat > b[3] + 0.15) continue;
    for (const r of shapes[code]) { if (inRing(lng, lat, r)) return code; for (const [x, y] of r) { const d = (x - lng) ** 2 + (y - lat) ** 2; if (d < bd) { bd = d; best = code; } } } }
  return best;
}

export type Town = { slug: string; name: string; n: number; region: string | null };
export type Placed = { city: string | null; lat: number | null; lng: number | null };

/** The towns that have listed clinics: how many, and the area most of them fall in (placed by their coordinates). */
export function listedTowns(cc: string, rows: Placed[]): Town[] {
  const m = new Map<string, Town & { votes: Record<string, number> }>();
  for (const r of rows) { if (!r.city) continue; const k = slugify(r.city); if (!k) continue; const t = m.get(k) ?? { slug: k, name: r.city, n: 0, region: null, votes: {} }; t.n++;
    const code = r.lat != null && r.lng != null ? regionOfPoint(cc, r.lat, r.lng) : null; if (code) t.votes[code] = (t.votes[code] ?? 0) + 1; m.set(k, t); }
  return [...m.values()].map(({ votes, ...t }) => ({ ...t, region: Object.entries(votes).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null }));
}

/** Every town of a country: those with listed clinics, plus the main towns of each area (for areas without a clinic yet). */
export function withMainTowns(cc: string, listed: Town[]): Town[] {
  const out = [...listed], seen = new Set(out.map((t) => t.slug));
  for (const r of regionsOf(cc)) for (const name of r.cities) { const k = slugify(name); if (k && !seen.has(k)) { seen.add(k); out.push({ slug: k, name, n: 0, region: r.code }); } }
  return out;
}

/** The list as it is written at build time: one short row per town with clinics. */
export type TownRow = [slug: string, name: string, n: number, region: string | null];
export const toRows = (towns: Town[]): TownRow[] => towns.filter((t) => t.n > 0).map((t) => [t.slug, t.name, t.n, t.region]);
export const fromRows = (rows: TownRow[]): Town[] => rows.map(([slug, name, n, region]) => ({ slug, name, n, region }));
