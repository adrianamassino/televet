import BUILT from "../generated/dir-data.json";
import { kept } from "./kept";
import { adminClient } from "./supabase";
import { slugify } from "./seo";

/**
 * The clinic directory as it was when the site was built.
 *
 * The directory is public data that changes only when clinics are imported: 11,000 clinics, 6,000 towns, and the pages
 * that crawlers walk most. Reading it from the database for every page was 95% of the database traffic on
 * 27/12/2026 and slowed the pages people use (search, booking). So the build writes one file per country
 * (scripts/build-directory.ts → public/dir-data/<key>/<cc>.json), the running site loads it once per server instance
 * and answers every directory page from memory: a crawler can walk the whole directory without one database read.
 *
 * The files travel with the static files of the site, in a folder whose name is drawn at random at every build and
 * known only to the site's code (src/generated/dir-data.json): nothing links to them and crawlers are told to stay out
 * (robots.txt, noindex). The data is shown through the pages, with its sources, as before.
 *
 * When the files are not there (local development, tests, a build that could not read the database), every function
 * here answers "not built" and the pages read the database exactly as they did.
 *
 * The rows are shared between requests: never modify them (copy, as `withClaims` does).
 */
export type DirListing = {
  id: string; name: string; address: string | null; postal_code: string | null; city: string | null; lat: number | null; lng: number | null;
  status: string; slug: string; practice_id: string | null; source: string | null; last_checked_at: string | null; updated_at: string | null;
};
export const DIR_COLS = ["id", "name", "address", "postal_code", "city", "lat", "lng", "status", "slug", "practice_id", "source", "last_checked_at", "updated_at"] as const;
/** The file: column names once, then one short row per clinic. */
export type DirFile = { cols: string[]; rows: unknown[][] };
export type Directory = { all: DirListing[]; bySlug: Map<string, DirListing>; byTown: Map<string, DirListing[]> };

export const pack = (listings: DirListing[]): DirFile => ({ cols: [...DIR_COLS], rows: listings.map((l) => DIR_COLS.map((c) => l[c] ?? null)) });
export function unpack(file: DirFile): DirListing[] {
  const at = DIR_COLS.map((c) => file.cols.indexOf(c));
  return file.rows.map((r) => Object.fromEntries(DIR_COLS.map((c, i) => [c, at[i] < 0 ? null : r[at[i]] ?? null])) as unknown as DirListing);
}
/** By address of the page: a clinic by its slug, the clinics of a town by the town's slug (in the order of the file: by name). */
export function indexDirectory(all: DirListing[]): Directory {
  const bySlug = new Map<string, DirListing>(), byTown = new Map<string, DirListing[]>();
  for (const l of all) {
    bySlug.set(l.slug, l);
    const t = slugify(l.city ?? ""); if (!t) continue;
    const g = byTown.get(t); if (g) g.push(l); else byTown.set(t, [l]);
  }
  return { all, bySlug, byTown };
}

type Assets = { fetch(input: Request): Promise<Response> };
/** The static files of the site, readable from the site's own code on Cloudflare; null anywhere else. */
async function staticFiles(): Promise<Assets | null> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    return (getCloudflareContext().env as unknown as { ASSETS?: Assets }).ASSETS ?? null;
  } catch { return null; }
}
/** Name of the folder of this build, or "" when the directory was not built. */
const KEY = String((BUILT as { key?: string }).key ?? "");
async function readFile<T>(name: string): Promise<T | null> {
  if (!/^[a-f0-9]{16,}$/.test(KEY)) return null;
  const files = await staticFiles();
  if (!files) return null;
  const r = await files.fetch(new Request(`https://static.files/dir-data/${KEY}/${name}`));
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`dir-data/${name}: HTTP ${r.status}`);
  return (await r.json()) as T;
}

/** The directory of a country as built, or null when it was not built (the caller then reads the database). */
export async function builtDirectory(country: string): Promise<Directory | null> {
  const cc = country.toUpperCase();
  try {
    return await kept(`dir-data:${cc}`, 12 * 3600_000, async () => {
      const file = await readFile<DirFile>(`${cc.toLowerCase()}.json`);
      return file ? indexDirectory(unpack(file)) : null;
    });
  } catch { return null; }
}
/** The countries whose directory was built, or null when nothing was built. */
export async function builtCountries(): Promise<string[] | null> {
  try { return await kept("dir-data:index", 12 * 3600_000, async () => (await readFile<{ countries: string[] }>("index.json"))?.countries ?? null); }
  catch { return null; }
}

export type Claim = { practice_id: string | null; practice: { slug: string; published: boolean } | null };
/**
 * Clinics of the directory that have joined Televet, as they are NOW: the built file only knows who had joined when
 * the site was built. One small read every ten minutes per country, and the last known answer for six hours if the
 * database does not answer (then, at worst, a clinic that has just joined is still shown as a plain listing).
 */
export async function claimedNow(country: string): Promise<Map<string, Claim>> {
  const cc = country.toUpperCase();
  try {
    return await kept(`dir-claimed:${cc}`, 10 * 60_000, async () => {
      const { data, error } = await adminClient().from("directory_listings")
        .select("slug, practice_id, practices!directory_listings_practice_id_fkey(slug, published)").eq("country", cc).eq("status", "claimed").limit(1000);
      if (error) throw new Error(error.message);
      return new Map((data ?? []).map((r) => [r.slug as string, { practice_id: r.practice_id as string | null, practice: (r.practices as unknown as Claim["practice"]) ?? null }]));
    }, { staleMs: 6 * 3600_000 });
  } catch { return new Map(); }
}
/** The clinics with who has joined since the build marked as such (copies: the built rows are never modified). */
export const withClaims = <T extends { slug: string; status: string }>(rows: T[], claims: Map<string, Claim>): T[] =>
  rows.map((r) => (claims.has(r.slug) && r.status !== "claimed" ? { ...r, status: "claimed" } : r));

/** Published practices of a country (name, address of their page, town): one read every ten minutes per country. */
export async function publishedPractices(country: string): Promise<{ name: string; slug: string; city: string | null }[]> {
  const cc = country.toUpperCase();
  try {
    return await kept(`dir-practices:${cc}`, 10 * 60_000, async () => {
      const { data, error } = await adminClient().from("practices").select("name, slug, city").eq("country", cc).eq("published", true).order("name").limit(1000);
      if (error) throw new Error(error.message);
      return (data ?? []) as { name: string; slug: string; city: string | null }[];
    }, { staleMs: 6 * 3600_000 });
  } catch { return []; }
}
