// Writes src/generated/top-towns.json: the biggest towns of each country in the directory (by number of clinics).
// The footer of every page and the home page show them. They used to be counted in the database while the site ran:
// a heavy read (thousands of towns) repeated by every new server instance, which kept the database busy during the
// crawler wave of 27/12/2026. Now the list is written when the site is built, and the running site reads no database
// for it. If the database cannot be read at build time, the committed list is kept as it is.
import fs from "node:fs";

const OUT = "src/generated/top-towns.json", KEEP = 24;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const keep = (why) => { console.log(`top towns: ${why}; the committed list is kept`); process.exit(0); };
if (!url || !key) keep("no database configured");
if (/\/\/(localhost|127\.0\.0\.1)/.test(url)) keep("local test database");

async function all(table, select, filter = "") {
  const rows = [];
  for (let from = 0; from < 200000; from += 1000) {
    const r = await fetch(`${url}/rest/v1/${table}?select=${select}${filter}&order=id&offset=${from}&limit=1000`, { headers: { apikey: key, authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(`${table}: HTTP ${r.status}`);
    const page = await r.json();
    rows.push(...page);
    if (page.length < 1000) break;
  }
  return rows;
}

try {
  // two light lists (no count computed by the database), counted here
  const [cities, listings] = [await all("cities", "id,name,slug,country"), await all("directory_listings", "city_id", "&status=neq.removed&city_id=not.is.null")];
  const n = new Map();
  for (const l of listings) n.set(l.city_id, (n.get(l.city_id) ?? 0) + 1);
  const out = {};
  for (const c of cities) { const k = n.get(c.id) ?? 0; if (k > 0) (out[c.country] ??= []).push({ name: c.name, slug: c.slug, n: k }); }
  const sorted = Object.fromEntries(Object.keys(out).sort().map((cc) => [cc, out[cc].sort((a, b) => b.n - a.n || (a.name < b.name ? -1 : 1)).slice(0, KEEP)]));
  const before = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
  // a partial read must not shrink the list: every country already listed must still be there
  const lost = Object.keys(before).filter((cc) => !sorted[cc]?.length);
  if (lost.length) keep(`the read lost ${lost.join(", ")}`);
  const text = "{\n" + Object.entries(sorted).map(([cc, towns]) => `  ${JSON.stringify(cc)}: [\n${towns.map((t) => "    " + JSON.stringify(t)).join(",\n")}\n  ]`).join(",\n") + "\n}\n";
  if (fs.existsSync(OUT) && fs.readFileSync(OUT, "utf8") === text) console.log("top towns: unchanged");
  else { fs.writeFileSync(OUT, text); console.log(`top towns: ${Object.entries(sorted).map(([cc, t]) => `${cc} ${t.length}`).join(", ")}`); }
} catch (e) { keep(`database not read (${String(e?.message ?? e).slice(0, 80)})`); }
