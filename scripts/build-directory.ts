// Writes what the running site needs to show the clinic directory without reading the database:
//  - src/generated/country-towns.json: every town with its number of clinics and its area;
//  - public/dir-data/<key>/<cc>.json: the clinics of each country (see src/lib/directory-built.ts), and index.json,
//    in a folder named at random at every build; the name goes to src/generated/dir-data.json for the site's code.
// Run when the site is built (package.json, "prebuild"), with the same code that places clinics while the site runs
// (src/lib/geo/place.ts). Reads public data with the public key only.
// If the database cannot be read, or the read looks partial, nothing is written: the towns already there are kept and
// the running site reads the database for the directory, as it did before.
import fs from "node:fs";
import { randomBytes } from "node:crypto";
import { listedTowns, toRows, type Placed, type TownRow } from "../src/lib/geo/place";
import { pack, type DirListing } from "../src/lib/directory-built";

const OUT = "src/generated/country-towns.json", DATA = "public/dir-data", KEYFILE = "src/generated/dir-data.json";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const keep = (why: string): never => { console.log(`country towns: ${why}; the list already there is kept`); process.exit(0); };

type Row = Placed & DirListing & { country: string };
async function directory(): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; from < 400000; from += 1000) {
    const r = await fetch(`${url}/rest/v1/directory_listings?select=country,id,name,address,postal_code,city,lat,lng,status,slug,practice_id,source,last_checked_at,updated_at&status=neq.removed&order=id&offset=${from}&limit=1000`, { headers: { apikey: key!, authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`directory_listings: HTTP ${r.status}`);
    const page = (await r.json()) as Row[];
    rows.push(...page);
    if (page.length < 1000) break;
  }
  return rows;
}

/** What is written for a set of clinics: for each country, its towns with clinics, biggest first. */
export function build(rows: Row[]): Record<string, TownRow[]> {
  const by = new Map<string, Row[]>();
  for (const r of rows) { const cc = (r.country ?? "").toUpperCase(); if (!cc) continue; (by.get(cc) ?? by.set(cc, []).get(cc)!).push(r); }
  return Object.fromEntries([...by.keys()].sort().map((cc) => [cc, toRows(listedTowns(cc, by.get(cc)!)).sort((a, b) => b[2] - a[2] || (a[0] < b[0] ? -1 : 1))]));
}

/** A partial read must not shrink the list: a country already listed keeps at least four fifths of its towns. */
export function shrunk(before: Record<string, TownRow[]>, after: Record<string, TownRow[]>): string[] {
  return Object.keys(before).filter((cc) => before[cc]?.length && (after[cc]?.length ?? 0) < before[cc].length * 0.8);
}

/** The clinics of each country as they are written to public/dir-data: by name, then by slug. */
export function files(rows: Row[]): Record<string, DirListing[]> {
  const by: Record<string, DirListing[]> = {};
  for (const r of rows) { const cc = (r.country ?? "").toUpperCase(); if (!cc || !r.slug || !r.id) continue; (by[cc] ??= []).push(r); }
  for (const cc of Object.keys(by)) by[cc].sort((a, b) => (a.name ?? "").localeCompare(b.name ?? "", "fr") || (a.slug < b.slug ? -1 : 1));
  return by;
}

export const write = (towns: Record<string, TownRow[]>): string =>
  "{\n" + Object.entries(towns).map(([cc, t]) => `  ${JSON.stringify(cc)}: [\n${t.map((x) => "    " + JSON.stringify(x)).join(",\n")}\n  ]`).join(",\n") + "\n}\n";

async function main() {
  // files of an earlier build must never be taken for today's: without a fresh read the running site reads the database
  fs.rmSync(DATA, { recursive: true, force: true });
  fs.writeFileSync(KEYFILE, '{ "key": "" }\n');
  if (!url || !key) keep("no database configured");
  // a local test database is skipped, unless asked for (to try the built files in a local preview)
  if (/\/\/(localhost|127\.0\.0\.1)/.test(url!) && process.env.DIRECTORY_FROM_LOCAL !== "1") keep("local test database");
  try {
    const rows = await directory();
    const towns = build(rows);
    const before = fs.existsSync(OUT) ? (JSON.parse(fs.readFileSync(OUT, "utf8")) as Record<string, TownRow[]>) : {};
    const lost = shrunk(before, towns);
    if (lost.length) keep(`the read lost towns of ${lost.join(", ")}`);
    if (!Object.keys(towns).length) keep("the directory came back empty");
    const text = write(towns);
    if (fs.existsSync(OUT) && fs.readFileSync(OUT, "utf8") === text) console.log("country towns: unchanged");
    else { fs.writeFileSync(OUT, text); console.log(`country towns: ${Object.entries(towns).map(([cc, t]) => `${cc} ${t.length}`).join(", ")}`); }
    const byCountry = files(rows);
    const folder = randomBytes(16).toString("hex");
    fs.mkdirSync(`${DATA}/${folder}`, { recursive: true });
    for (const [cc, list] of Object.entries(byCountry)) fs.writeFileSync(`${DATA}/${folder}/${cc.toLowerCase()}.json`, JSON.stringify(pack(list)));
    fs.writeFileSync(`${DATA}/${folder}/index.json`, JSON.stringify({ countries: Object.keys(byCountry).sort(), built: new Date().toISOString() }));
    fs.writeFileSync(KEYFILE, `{ "key": "${folder}" }\n`);   // last: the site's code looks for the files only once they are all written
    console.log(`directory files: ${Object.entries(byCountry).map(([cc, l]) => `${cc} ${l.length}`).join(", ")}`);
  } catch (e) { keep(`database not read (${String((e as Error)?.message ?? e).slice(0, 80)})`); }
}
if (process.argv[1]?.endsWith("build-directory.ts")) void main();
