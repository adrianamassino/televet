// Writes src/generated/price-floors.json: the lowest price a client pays per country for a video consultation and a
// home visit, as the running site computes them from the vets' agendas (GET /api/price-floors, see src/lib/real-prices.ts).
// Run by .github/workflows/prices.yml: when the file changes, the commit publishes the site again, so the pages built
// ahead (articles, pricing, FAQ) show the new price. The file is also what the site falls back on if the agendas cannot be read.
//   node scripts/price-floors.mjs <file.json>      (or JSON on standard input)
import fs from "node:fs";

const OUT = "src/generated/price-floors.json", KINDS = ["video", "home"];
const raw = JSON.parse(fs.readFileSync(process.argv[2] ?? 0, "utf8"));
const fail = (why) => { console.error(`price-floors: ${why}; nothing written`); process.exit(1); };

if (!raw || typeof raw !== "object" || Array.isArray(raw)) fail("not an object");
const out = {};
for (const cc of Object.keys(raw).sort()) {
  if (!/^[A-Z]{2}$/.test(cc)) fail(`"${cc}" is not a country code`);
  const row = raw[cc];
  if (!row || typeof row !== "object" || Array.isArray(row)) fail(`${cc}: not an object`);
  const extra = Object.keys(row).filter((k) => !KINDS.includes(k));
  if (extra.length) fail(`${cc}: unknown kind ${extra.join(", ")}`);
  const f = {};
  for (const k of KINDS) {
    if (row[k] == null) continue;
    const { cents, currency } = row[k];
    if (!Number.isInteger(cents) || cents < 500 || cents > 100_000_000) fail(`${cc}.${k}: ${cents} is not a real price in cents`);
    if (!/^[A-Z]{3}$/.test(String(currency))) fail(`${cc}.${k}: "${currency}" is not a currency`);
    f[k] = { cents, currency };
  }
  if (Object.keys(f).length) out[cc] = f;
}
// every price vanishing at once is far more likely a reading problem than vets all leaving: a person must look
const before = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
if (Object.keys(before).length > 0 && Object.keys(out).length === 0) fail("no price left in any country");

const next = JSON.stringify(out, null, 2) + "\n";
if (fs.existsSync(OUT) && fs.readFileSync(OUT, "utf8") === next) { console.log("price-floors: unchanged"); process.exit(0); }
fs.writeFileSync(OUT, next);
const show = (o) => Object.entries(o).map(([cc, f]) => `${cc} ${KINDS.filter((k) => f[k]).map((k) => `${k} ${f[k].cents / 100} ${f[k].currency}`).join(", ")}`).join(" · ") || "none";
console.log(`price-floors: ${show(before)}  →  ${show(out)}`);
