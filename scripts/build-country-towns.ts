// Writes src/generated/country-towns.json: every town of the directory with its number of clinics and its area.
// Run when the site is built (package.json, "prebuild"), with the same code that places clinics while the site runs
// (src/lib/geo/place.ts). The running site then reads no database for the lists of towns: it used to read the whole
// directory (7,000 rows for France alone) in every new server instance.
// If the database cannot be read, or the read looks partial, the list already there is kept as it is.
import fs from "node:fs";
import { listedTowns, toRows, type Placed, type TownRow } from "../src/lib/geo/place";

const OUT = "src/generated/country-towns.json";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const keep = (why: string): never => { console.log(`country towns: ${why}; the list already there is kept`); process.exit(0); };

type Row = Placed & { country: string };
async function directory(): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; from < 400000; from += 1000) {
    const r = await fetch(`${url}/rest/v1/directory_listings?select=country,city,lat,lng&status=neq.removed&order=id&offset=${from}&limit=1000`, { headers: { apikey: key!, authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(20000) });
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

export const write = (towns: Record<string, TownRow[]>): string =>
  "{\n" + Object.entries(towns).map(([cc, t]) => `  ${JSON.stringify(cc)}: [\n${t.map((x) => "    " + JSON.stringify(x)).join(",\n")}\n  ]`).join(",\n") + "\n}\n";

async function main() {
  if (!url || !key) keep("no database configured");
  if (/\/\/(localhost|127\.0\.0\.1)/.test(url!)) keep("local test database");
  try {
    const towns = build(await directory());
    const before = fs.existsSync(OUT) ? (JSON.parse(fs.readFileSync(OUT, "utf8")) as Record<string, TownRow[]>) : {};
    const lost = shrunk(before, towns);
    if (lost.length) keep(`the read lost towns of ${lost.join(", ")}`);
    if (!Object.keys(towns).length) keep("the directory came back empty");
    const text = write(towns);
    if (fs.existsSync(OUT) && fs.readFileSync(OUT, "utf8") === text) console.log("country towns: unchanged");
    else { fs.writeFileSync(OUT, text); console.log(`country towns: ${Object.entries(towns).map(([cc, t]) => `${cc} ${t.length}`).join(", ")}`); }
  } catch (e) { keep(`database not read (${String((e as Error)?.message ?? e).slice(0, 80)})`); }
}
if (process.argv[1]?.endsWith("build-country-towns.ts")) void main();
