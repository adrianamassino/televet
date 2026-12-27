// One-off: builds src/lib/geo/{regions,shapes}.json from Natural Earth (public domain).
// node scripts/build-regions.mjs <admin1.geojson> <populated_places.geojson>
import fs from "node:fs";
const [, , A, P] = process.argv;
const CC = "FR BE CH IT ES PT DE AT PL GB US AU MX AR UY CL BR".split(" ");
const LANGS = ["fr", "en", "it", "es", "pt", "de", "pl", "nl"];
// ł and ß are written l and ss, as slugify() does in the site (src/lib/seo.ts): «Łódź» is «lodz», not «odz»
const slug = (s) => s.toLowerCase().replace(/ł/g, "l").replace(/ß/g, "ss").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const AU_OK = new Set(["AU-NSW", "AU-VIC", "AU-QLD", "AU-WA", "AU-SA", "AU-TAS", "AU-ACT", "AU-NT"]);
const LOCAL = { FR: "FR", BE: "FR", CH: "FR", IT: "IT", ES: "ES", MX: "ES", AR: "ES", UY: "ES", CL: "ES", PT: "PT", BR: "PT", DE: "DE", AT: "DE", PL: "PL", GB: "EN", US: "EN", AU: "EN" };
const GB = { East: "East of England", Eastern: "Scotland", "North Eastern": "Scotland", "South Western": "Scotland", "Highlands and Islands": "Scotland", "East Wales": "Wales", "West Wales and the Valleys": "Wales" };
// Douglas–Peucker
function dp(pts, tol) { if (pts.length < 4) return pts; const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
  while (st.length) { const [a, b] = st.pop(); let md = 0, mi = -1; const [x1, y1] = pts[a], [x2, y2] = pts[b], dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1e-12;
    for (let i = a + 1; i < b; i++) { const t = Math.max(0, Math.min(1, ((pts[i][0] - x1) * dx + (pts[i][1] - y1) * dy) / L)); const ex = pts[i][0] - x1 - t * dx, ey = pts[i][1] - y1 - t * dy, d = ex * ex + ey * ey; if (d > md) { md = d; mi = i; } }
    if (md > tol * tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); } }
  return pts.filter((_, i) => keep[i]); }
const area = (r) => { let s = 0; for (let i = 0; i < r.length - 1; i++) s += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return Math.abs(s / 2); };
const inRing = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const rd = (n) => Math.round(n * 1000) / 1000;

const adm = JSON.parse(fs.readFileSync(A)).features, regions = {}, shapes = {}, full = {};
for (const f of adm) { const p = f.properties, cc = p.iso_a2; if (!CC.includes(cc) || !p.name) continue; if (cc === "AU" && !AU_OK.has(p.iso_3166_2)) continue;
  const gb = cc === "GB", base = gb ? (GB[p.region] ?? p.region) : p.name; if (!base) continue;
  const code = gb ? `GB-${slug(base)}` : p.iso_3166_2;
  const list = (regions[cc] ??= []); let r = list.find((x) => x.code === code);
  if (!r) { const names = {}; if (!gb) for (const l of LANGS) { let n = p[`name_${l}`]; if (!n || /^(dell'|della |del |di |d'|de la |de |du |des )/.test(n)) continue; n = n[0].toUpperCase() + n.slice(1); if (n !== base) names[l] = n; }
    r = { code, slug: slug(base), name: base, ...(Object.keys(names).length ? { names } : {}), cities: [] }; list.push(r); }
  const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
  const rings = polys.map((pl) => pl[0]); const big = Math.max(...rings.map(area));
  for (const ring of rings) { ((full[cc] ??= {})[code] ??= []).push(ring); if (area(ring) < Math.max(0.002, big * 0.002) && area(ring) !== big) continue; const s = dp(ring, 0.01).map(([x, y]) => [rd(x), rd(y)]); if (s.length >= 4) ((shapes[cc] ??= {})[code] ??= []).push(s); } }
// main towns of each region (for countries/areas where no clinic is listed yet)
for (const f of JSON.parse(fs.readFileSync(P)).features) { const p = f.properties, cc = p.ISO_A2; if (!full[cc]) continue; const [x, y] = f.geometry.coordinates;
  const code = Object.keys(full[cc]).find((c) => full[cc][c].some((r) => inRing(x, y, r))); if (!code) continue;
  regions[cc].find((r) => r.code === code).cities.push([p[`NAME_${LOCAL[cc]}`] || p.NAME, p.POP_MAX || 0]); }
for (const cc of Object.keys(regions)) { const seen = new Set();
  for (const r of regions[cc]) { let s = r.slug, i = 2; while (seen.has(s)) s = `${r.slug}-${i++}`; seen.add(r.slug = s); r.cities = r.cities.sort((a, b) => b[1] - a[1]).slice(0, 15).map((c) => c[0]); }
  regions[cc].sort((a, b) => a.name.localeCompare(b.name)); }
fs.writeFileSync("src/lib/geo/regions.json", JSON.stringify(regions));
fs.writeFileSync("src/lib/geo/shapes.json", JSON.stringify(shapes));
for (const cc of CC) console.log(cc, regions[cc]?.length, "towns", regions[cc]?.reduce((n, r) => n + r.cities.length, 0), "empty", regions[cc]?.filter((r) => !r.cities.length).length);
