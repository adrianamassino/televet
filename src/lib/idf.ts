/**
 * Paris and Île-de-France, for the home-visit landing pages (/fr/fr/veterinaire-a-domicile/<area>).
 * Facts only: names, official quartiers, postal codes, neighbouring areas and approximate centres
 * (used to match vets who travel within a radius). No invented vets, prices or opening hours.
 */
export type AreaKind = "region" | "city" | "arr" | "dep" | "town";
export type Area = {
  slug: string; kind: AreaKind; name: string; /** "à Paris 15e", "dans les Hauts-de-Seine" */ at: string;
  codes: string[]; /** postal code prefixes matched against vets' zones ("75" = all of Paris) */
  lat: number; lng: number; quartiers?: string[]; near?: string[]; parent?: string; dep?: string;
};

const ARR: [number, string[], number, number, number[]][] = [
  [1, ["Saint-Germain-l'Auxerrois", "Les Halles", "Palais-Royal", "Place Vendôme"], 48.8625, 2.3363, [2, 3, 4, 6, 7, 8]],
  [2, ["Gaillon", "Vivienne", "Mail", "Bonne-Nouvelle"], 48.8683, 2.3428, [1, 3, 9, 10]],
  [3, ["Arts-et-Métiers", "Enfants-Rouges", "Archives", "Sainte-Avoye"], 48.863, 2.36, [2, 4, 10, 11]],
  [4, ["Saint-Merri", "Saint-Gervais", "Arsenal", "Notre-Dame"], 48.8543, 2.3576, [1, 3, 5, 11, 12]],
  [5, ["Saint-Victor", "Jardin des Plantes", "Val-de-Grâce", "Sorbonne"], 48.8445, 2.35, [4, 6, 13, 14]],
  [6, ["Monnaie", "Odéon", "Notre-Dame-des-Champs", "Saint-Germain-des-Prés"], 48.8491, 2.3326, [1, 5, 7, 14, 15]],
  [7, ["Saint-Thomas-d'Aquin", "Invalides", "École-Militaire", "Gros-Caillou"], 48.8562, 2.3121, [1, 6, 8, 15, 16]],
  [8, ["Champs-Élysées", "Faubourg-du-Roule", "Madeleine", "Europe"], 48.8728, 2.3125, [1, 7, 9, 16, 17]],
  [9, ["Saint-Georges", "Chaussée-d'Antin", "Faubourg-Montmartre", "Rochechouart"], 48.877, 2.3375, [2, 8, 10, 17, 18]],
  [10, ["Saint-Vincent-de-Paul", "Porte-Saint-Denis", "Porte-Saint-Martin", "Hôpital-Saint-Louis"], 48.8761, 2.3607, [2, 3, 9, 11, 18, 19]],
  [11, ["Folie-Méricourt", "Roquette", "Sainte-Marguerite", "Belleville"], 48.859, 2.38, [3, 4, 10, 12, 19, 20]],
  [12, ["Bel-Air", "Picpus", "Bercy", "Quinze-Vingts"], 48.835, 2.421, [4, 11, 13, 20]],
  [13, ["Salpêtrière", "Gare", "Maison-Blanche", "Croulebarbe"], 48.8283, 2.3622, [5, 12, 14]],
  [14, ["Montparnasse", "Parc-de-Montsouris", "Petit-Montrouge", "Plaisance"], 48.8291, 2.3265, [5, 6, 13, 15]],
  [15, ["Saint-Lambert", "Necker", "Grenelle", "Javel"], 48.8401, 2.293, [6, 7, 14, 16]],
  [16, ["Auteuil", "Muette", "Porte-Dauphine", "Chaillot"], 48.8603, 2.262, [7, 8, 15, 17]],
  [17, ["Ternes", "Plaine-de-Monceaux", "Batignolles", "Épinettes"], 48.8873, 2.3067, [8, 9, 16, 18]],
  [18, ["Grandes-Carrières", "Clignancourt", "Goutte-d'Or", "La Chapelle"], 48.8925, 2.3484, [9, 10, 17, 19]],
  [19, ["La Villette", "Pont-de-Flandre", "Amérique", "Combat"], 48.8871, 2.3848, [10, 11, 18, 20]],
  [20, ["Belleville", "Saint-Fargeau", "Père-Lachaise", "Charonne"], 48.8634, 2.4012, [11, 12, 19]],
];
/** Towns just outside Paris, next to an arrondissement */
const ARR_TOWNS: Record<number, string[]> = {
  12: ["vincennes", "saint-mande", "charenton-le-pont"], 13: ["ivry-sur-seine"], 14: ["montrouge", "vanves"], 15: ["issy-les-moulineaux", "vanves"],
  16: ["boulogne-billancourt", "neuilly-sur-seine"], 17: ["levallois-perret", "clichy", "neuilly-sur-seine"], 18: ["saint-ouen-sur-seine", "saint-denis"],
  19: ["pantin", "aubervilliers"], 20: ["montreuil", "bagnolet"],
};
export const arrSlug = (n: number) => `paris-${n === 1 ? "1er" : `${n}e`}`;
const arrName = (n: number) => `Paris ${n === 1 ? "1er" : `${n}e`}`;

const DEPS: [string, string, string, number, number][] = [
  ["92", "Hauts-de-Seine", "dans les Hauts-de-Seine", 48.84, 2.24], ["93", "Seine-Saint-Denis", "en Seine-Saint-Denis", 48.91, 2.48],
  ["94", "Val-de-Marne", "dans le Val-de-Marne", 48.78, 2.47], ["77", "Seine-et-Marne", "en Seine-et-Marne", 48.62, 2.98],
  ["78", "Yvelines", "dans les Yvelines", 48.81, 1.85], ["91", "Essonne", "dans l'Essonne", 48.52, 2.24], ["95", "Val-d'Oise", "dans le Val-d'Oise", 49.08, 2.13],
];
const TOWNS: [string, string, string[], number, number][] = [
  ["Boulogne-Billancourt", "92", ["92100"], 48.8397, 2.2399], ["Neuilly-sur-Seine", "92", ["92200"], 48.8846, 2.2697], ["Levallois-Perret", "92", ["92300"], 48.895, 2.2875],
  ["Issy-les-Moulineaux", "92", ["92130"], 48.8245, 2.27], ["Courbevoie", "92", ["92400"], 48.8973, 2.2524], ["Rueil-Malmaison", "92", ["92500"], 48.8778, 2.1803],
  ["Saint-Cloud", "92", ["92210"], 48.844, 2.219], ["Garches", "92", ["92380"], 48.845, 2.188], ["Nanterre", "92", ["92000"], 48.8924, 2.2069],
  ["Clichy", "92", ["92110"], 48.904, 2.306], ["Puteaux", "92", ["92800"], 48.884, 2.238], ["Sèvres", "92", ["92310"], 48.824, 2.211],
  ["Meudon", "92", ["92190", "92360"], 48.813, 2.238], ["Colombes", "92", ["92700"], 48.923, 2.252], ["Asnières-sur-Seine", "92", ["92600"], 48.911, 2.285],
  ["Montrouge", "92", ["92120"], 48.816, 2.319], ["Vanves", "92", ["92170"], 48.821, 2.29], ["Suresnes", "92", ["92150"], 48.871, 2.229],
  ["Montreuil", "93", ["93100"], 48.861, 2.443], ["Saint-Denis", "93", ["93200", "93210"], 48.936, 2.357], ["Saint-Ouen-sur-Seine", "93", ["93400"], 48.912, 2.334],
  ["Pantin", "93", ["93500"], 48.894, 2.409], ["Aubervilliers", "93", ["93300"], 48.914, 2.382], ["Bagnolet", "93", ["93170"], 48.869, 2.418],
  ["Vincennes", "94", ["94300"], 48.847, 2.439], ["Saint-Mandé", "94", ["94160"], 48.842, 2.419], ["Charenton-le-Pont", "94", ["94220"], 48.822, 2.414],
  ["Créteil", "94", ["94000"], 48.79, 2.455], ["Nogent-sur-Marne", "94", ["94130"], 48.837, 2.483], ["Saint-Maur-des-Fossés", "94", ["94100", "94210"], 48.799, 2.499],
  ["Ivry-sur-Seine", "94", ["94200"], 48.813, 2.387], ["Versailles", "78", ["78000"], 48.8049, 2.1204], ["Saint-Germain-en-Laye", "78", ["78100"], 48.899, 2.094],
  ["Le Vésinet", "78", ["78110"], 48.893, 2.13], ["Chatou", "78", ["78400"], 48.889, 2.158],
];
const slug = (x: string) => x.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const depSlugOf = (code: string) => slug(DEPS.find((d) => d[0] === code)![1]);

export const AREAS: Area[] = [
  { slug: "ile-de-france", kind: "region", name: "Île-de-France", at: "en Île-de-France", codes: ["75", "77", "78", "91", "92", "93", "94", "95"], lat: 48.8566, lng: 2.3522 },
  { slug: "paris", kind: "city", name: "Paris", at: "à Paris", codes: ["75"], lat: 48.8566, lng: 2.3522, parent: "ile-de-france", near: DEPS.slice(0, 3).map((d) => slug(d[1])) },
  ...ARR.map(([n, q, lat, lng, near]): Area => ({ slug: arrSlug(n), kind: "arr", name: arrName(n), at: `à ${arrName(n)}`, codes: n === 16 ? ["75016", "75116"] : [`750${String(n).padStart(2, "0")}`],
    lat, lng, quartiers: q, near: [...near.map(arrSlug), ...(ARR_TOWNS[n] ?? [])], parent: "paris" })),
  ...DEPS.map(([code, name, at, lat, lng]): Area => ({ slug: slug(name), kind: "dep", name: `${name} (${code})`, at, codes: [code], lat, lng, parent: "ile-de-france", dep: code })),
  ...TOWNS.map(([name, dep, codes, lat, lng]): Area => ({ slug: slug(name), kind: "town", name, at: `à ${name}`, codes, lat, lng, parent: depSlugOf(dep), dep })),
];
const BY = new Map(AREAS.map((a) => [a.slug, a]));
export const idfArea = (s: string) => BY.get(s);
export const childrenOf = (s: string) => AREAS.filter((a) => a.parent === s);
export const mainCode = (a: Area) => (a.kind === "arr" || a.kind === "town" ? a.codes[0] : a.kind === "dep" ? a.codes[0] : "Paris");

/** Distance in km between two points (haversine). */
export function km(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = (x: number) => (x * Math.PI) / 180, R = 6371;
  const h = Math.sin(r(bLat - aLat) / 2) ** 2 + Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.sin(r(bLng - aLng) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export type ZoneLike = { postal_codes?: string[] | null; center_lat?: number | null; center_lng?: number | null; radius_km?: number | string | null };
/** Does a vet travel to this area? Their own postal code, a postal-code zone, or a radius around their base. */
export function coversArea(a: Area, p: { postal_code?: string | null; service_zones?: ZoneLike[] | null }) {
  const hit = (pc: string) => a.codes.some((c) => pc.replace(/\s/g, "").startsWith(c));
  if (p.postal_code && hit(p.postal_code)) return true;
  for (const z of p.service_zones ?? []) {
    if ((z.postal_codes ?? []).some(hit)) return true;
    const rad = Number(z.radius_km ?? 0);
    if (rad > 0 && z.center_lat != null && z.center_lng != null && km(z.center_lat, z.center_lng, a.lat, a.lng) <= rad + (a.kind === "dep" ? 15 : a.kind === "region" ? 40 : 1)) return true;
  }
  return false;
}

/**
 * The area of Paris and its region that a search text names: "Paris", "paris 11e", "Vincennes", "Hauts-de-Seine", "92", "75011".
 * The search uses it to find the vets whose zones cover a place typed by name without depending on the address lookup,
 * which for a whole city may give no postal code, or several. Undefined for anything else: the lookup then decides.
 */
export function idfAreaOf(text: string): Area | undefined {
  const t = String(text ?? "").split(",")[0].trim();
  if (!t || t.length > 60) return undefined;
  if (/^\d{2}$/.test(t)) return t === "75" ? BY.get("paris") : AREAS.find((a) => a.kind === "dep" && a.codes[0] === t);
  if (/^\d{5}$/.test(t)) return AREAS.find((a) => (a.kind === "arr" || a.kind === "town") && a.codes.includes(t));
  const arr = /^paris[\s-]*(\d{1,2})\s*(?:er|e|eme|ème)?(?:\s+arrondissement)?$/i.exec(t);
  if (arr) return BY.get(arrSlug(Number(arr[1])));
  return BY.get(slug(t));
}
