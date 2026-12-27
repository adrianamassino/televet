import "server-only";
import REGIONS from "./geo/regions.json";
import SHAPES from "./geo/shapes.json";
import { adminClient } from "./supabase";
import { fetchAll } from "./fetch-all";
import { kept } from "./kept";
import { slugify } from "./seo";

/** First-level areas of every country (provinces, states, cantons, departments…) and their towns.
 *  Source: Natural Earth (public domain). A clinic is placed in an area from its coordinates. */
export type Region = { code: string; slug: string; name: string; names?: Record<string, string>; cities: string[] };
const R = REGIONS as unknown as Record<string, Region[]>;
const S = SHAPES as unknown as Record<string, Record<string, number[][][]>>;

export const regionsOf = (cc: string): Region[] => R[cc.toUpperCase()] ?? [];
export const regionBySlug = (cc: string, slug: string) => regionsOf(cc).find((r) => r.slug === slug);
export const regionName = (r: Region, lang: string) => r.names?.[lang] ?? r.name;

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
/** Every town of a country: those with listed clinics (placed by coordinates) plus the main towns of each area.
 *  Thousands of rows and a point-in-area test for each: worked out at most twice a day per server instance. */
async function towns(cc: string, withDirectory: boolean): Promise<Town[]> {
  const m = new Map<string, Town & { votes: Record<string, number> }>();
  if (withDirectory) {
    const { data, error } = await fetchAll<{ city: string | null; lat: number | null; lng: number | null }>((f, t) =>
      adminClient().from("directory_listings").select("city, lat, lng").eq("country", cc).neq("status", "removed").order("id").range(f, t));
    if (error) throw error;
    for (const r of data) { if (!r.city) continue; const k = slugify(r.city); if (!k) continue; const t = m.get(k) ?? { slug: k, name: r.city, n: 0, region: null, votes: {} }; t.n++;
      const code = r.lat != null && r.lng != null ? regionOfPoint(cc, r.lat, r.lng) : null; if (code) t.votes[code] = (t.votes[code] ?? 0) + 1; m.set(k, t); }
  }
  const out: Town[] = [...m.values()].map(({ votes, ...t }) => ({ ...t, region: Object.entries(votes).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null }));
  const seen = new Set(out.map((t) => t.slug));
  for (const r of regionsOf(cc)) for (const name of r.cities) { const k = slugify(name); if (k && !seen.has(k)) { seen.add(k); out.push({ slug: k, name, n: 0, region: r.code }); } }
  return out;
}
export async function countryTowns(country: string): Promise<Town[]> {
  const cc = country.toUpperCase();
  try { return await kept(`country-towns:${cc}`, 12 * 3600 * 1000, () => towns(cc, true)); }
  catch { return towns(cc, false); } // directory unavailable: main towns only, and nothing is kept
}

export const AREA_COPY: Record<string, { byArea: string; towns: string; other: string; none: string; soon: (c: string) => string; clinics: (n: number) => string; lead: (a: string) => string }> = {
  fr: { byArea: "Vétérinaires par région", towns: "Villes", other: "Autres zones", none: "Aucune clinique répertoriée pour le moment dans cette zone. Un vétérinaire en visio peut déjà vous conseiller.", soon: (c) => `Aucune clinique n'est encore répertoriée à ${c}. Vous pouvez déjà consulter un vétérinaire en visio ou demander une visite à domicile.`, clinics: (n) => `${n} clinique${n > 1 ? "s" : ""}`, lead: (a) => `Trouvez un vétérinaire en ${a} : cliniques ville par ville, vétérinaires à domicile et consultation en visio.` },
  it: { byArea: "Veterinari per zona", towns: "Città e comuni", other: "Altre zone", none: "Nessuna clinica in elenco per ora in questa zona. Un veterinario online può già consigliarti.", soon: (c) => `Nessuna clinica è ancora in elenco a ${c}. Puoi già parlare con un veterinario online o chiedere una visita a domicilio.`, clinics: (n) => `${n} ${n === 1 ? "clinica" : "cliniche"}`, lead: (a) => `Trova un veterinario in zona ${a}: cliniche città per città, veterinari a domicilio e visita online.` },
  en: { byArea: "Vets by area", towns: "Towns and cities", other: "Other areas", none: "No clinic listed yet in this area. A vet by video can already advise you.", soon: (c) => `No clinic is listed yet in ${c}. You can already talk to a vet by video or ask for a home visit.`, clinics: (n) => `${n} clinic${n === 1 ? "" : "s"}`, lead: (a) => `Find a vet in ${a}: clinics town by town, home-visit vets and video consultations.` },
  es: { byArea: "Veterinarios por zona", towns: "Ciudades y municipios", other: "Otras zonas", none: "Todavía no hay clínicas en la lista de esta zona. Un veterinario online ya puede aconsejarte.", soon: (c) => `Todavía no hay clínicas en la lista de ${c}. Ya puedes hablar con un veterinario online o pedir una visita a domicilio.`, clinics: (n) => `${n} clínica${n === 1 ? "" : "s"}`, lead: (a) => `Encuentra un veterinario en ${a}: clínicas ciudad por ciudad, veterinarios a domicilio y consulta online.` },
  pt: { byArea: "Veterinários por zona", towns: "Cidades", other: "Outras zonas", none: "Ainda não há clínicas listadas nesta zona. Um veterinário online já pode aconselhar.", soon: (c) => `Ainda não há clínicas listadas em ${c}. Já pode falar com um veterinário online ou pedir uma visita ao domicílio.`, clinics: (n) => `${n} clínica${n === 1 ? "" : "s"}`, lead: (a) => `Encontre um veterinário em ${a}: clínicas cidade a cidade, veterinários ao domicílio e consulta online.` },
  de: { byArea: "Tierärzte nach Region", towns: "Städte und Gemeinden", other: "Weitere Regionen", none: "In dieser Region ist noch keine Praxis gelistet. Ein Online-Tierarzt kann Sie bereits beraten.", soon: (c) => `In ${c} ist noch keine Praxis gelistet. Sie können bereits per Video mit einem Tierarzt sprechen oder einen Hausbesuch anfragen.`, clinics: (n) => `${n} ${n === 1 ? "Praxis" : "Praxen"}`, lead: (a) => `Tierarzt in ${a} finden: Praxen nach Ort, Hausbesuche und Videosprechstunde.` },
  pl: { byArea: "Weterynarze według regionu", towns: "Miasta i miejscowości", other: "Inne regiony", none: "W tym regionie nie ma jeszcze żadnej lecznicy na liście. Weterynarz online może już doradzić.", soon: (c) => `Na liście nie ma jeszcze lecznic: ${c}. Możesz już porozmawiać z weterynarzem online lub zamówić wizytę domową.`, clinics: (n) => `lecznice: ${n}`, lead: (a) => `Znajdź weterynarza — ${a}: lecznice według miejscowości, wizyty domowe i konsultacje wideo.` },
  nl: { byArea: "Dierenartsen per regio", towns: "Steden en gemeenten", other: "Andere regio's", none: "In deze regio staat nog geen praktijk vermeld. Een online dierenarts kan u al adviseren.", soon: (c) => `In ${c} staat nog geen praktijk vermeld. U kunt al videobellen met een dierenarts of een huisbezoek aanvragen.`, clinics: (n) => `${n} ${n === 1 ? "praktijk" : "praktijken"}`, lead: (a) => `Vind een dierenarts in ${a}: praktijken per plaats, dierenartsen aan huis en videoconsult.` },
};
export const areaCopy = (lang: string) => AREA_COPY[lang] ?? AREA_COPY.en;
