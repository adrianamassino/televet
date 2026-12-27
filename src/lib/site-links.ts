import { publicClient } from "./supabase";
import { kept } from "./kept";
import { fetchAll } from "./fetch-all";
import { listPosts, type Post } from "./blog";
import { SERVICE_SLUGS } from "./seo";
import { speciesSlug, pageName } from "./species";

/**
 * Internal linking (SEO): the same blocks of links in the footer of every page, on the home and under the articles,
 * so that no page is more than two clicks from any other and none is left without a link pointing to it.
 */
export interface LinkCopy { services: string; video: string; home: string; clinic: string; search: string; pricing: string; animals: string; towns: string; vetIn: string; guides: string; allGuides: string; televet: string; about: string; faq: string; pro: string; contact: string; dir: string; byDep: string; allTowns: string; seeAlso: string; latest: string; account: string }
export const LINK_COPY: Record<string, LinkCopy> = {
  fr: { services: "Services", video: "Vétérinaire en visio", home: "Vétérinaire à domicile", clinic: "Clinique vétérinaire", search: "Trouver un vétérinaire", pricing: "Tarifs", animals: "Par animal", towns: "Villes", vetIn: "Vétérinaire {c}", guides: "Guides santé", allGuides: "Tous les articles", televet: "Televet", about: "À propos", faq: "Questions fréquentes", pro: "Espace vétérinaires", contact: "Contact", dir: "Annuaire des cliniques", byDep: "Vétérinaires par département", allTowns: "Toutes les villes", seeAlso: "À lire aussi", latest: "Derniers conseils vétérinaires", account: "Mon compte" },
  it: { services: "Servizi", video: "Veterinario online", home: "Veterinario a domicilio", clinic: "Clinica veterinaria", search: "Trova un veterinario", pricing: "Prezzi", animals: "Per animale", towns: "Città", vetIn: "Veterinario {c}", guides: "Guide alla salute", allGuides: "Tutti gli articoli", televet: "Televet", about: "Chi siamo", faq: "Domande frequenti", pro: "Area veterinari", contact: "Contatti", dir: "Elenco delle cliniche", byDep: "Veterinari per zona", allTowns: "Tutte le città", seeAlso: "Leggi anche", latest: "Ultimi consigli veterinari", account: "Il mio account" },
  en: { services: "Services", video: "Online vet", home: "Home-visit vet", clinic: "Vet clinic", search: "Find a vet", pricing: "Pricing", animals: "By animal", towns: "Towns", vetIn: "Vet in {c}", guides: "Health guides", allGuides: "All articles", televet: "Televet", about: "About", faq: "FAQ", pro: "For vets", contact: "Contact", dir: "Clinic directory", byDep: "Vets by area", allTowns: "All towns", seeAlso: "Read next", latest: "Latest vet advice", account: "My account" },
  es: { services: "Servicios", video: "Veterinario online", home: "Veterinario a domicilio", clinic: "Clínica veterinaria", search: "Buscar un veterinario", pricing: "Precios", animals: "Por animal", towns: "Ciudades", vetIn: "Veterinario en {c}", guides: "Guías de salud", allGuides: "Todos los artículos", televet: "Televet", about: "Quiénes somos", faq: "Preguntas frecuentes", pro: "Espacio veterinarios", contact: "Contacto", dir: "Directorio de clínicas", byDep: "Veterinarios por zona", allTowns: "Todas las ciudades", seeAlso: "Leer también", latest: "Últimos consejos veterinarios", account: "Mi cuenta" },
  pt: { services: "Serviços", video: "Veterinário online", home: "Veterinário ao domicílio", clinic: "Clínica veterinária", search: "Encontrar um veterinário", pricing: "Preços", animals: "Por animal", towns: "Cidades", vetIn: "Veterinário em {c}", guides: "Guias de saúde", allGuides: "Todos os artigos", televet: "Televet", about: "Sobre nós", faq: "Perguntas frequentes", pro: "Área veterinários", contact: "Contacto", dir: "Diretório de clínicas", byDep: "Veterinários por zona", allTowns: "Todas as cidades", seeAlso: "Leia também", latest: "Últimos conselhos veterinários", account: "A minha conta" },
  de: { services: "Leistungen", video: "Online-Tierarzt", home: "Tierarzt-Hausbesuch", clinic: "Tierarztpraxis", search: "Tierarzt finden", pricing: "Preise", animals: "Nach Tierart", towns: "Städte", vetIn: "Tierarzt {c}", guides: "Gesundheitsratgeber", allGuides: "Alle Artikel", televet: "Televet", about: "Über uns", faq: "Häufige Fragen", pro: "Für Tierärzte", contact: "Kontakt", dir: "Praxisverzeichnis", byDep: "Tierärzte nach Region", allTowns: "Alle Städte", seeAlso: "Auch interessant", latest: "Neueste Tierarzt-Tipps", account: "Mein Konto" },
  pl: { services: "Usługi", video: "Weterynarz online", home: "Weterynarz z dojazdem", clinic: "Przychodnia weterynaryjna", search: "Znajdź weterynarza", pricing: "Cennik", animals: "Według zwierzęcia", towns: "Miasta", vetIn: "Weterynarz {c}", guides: "Poradniki zdrowotne", allGuides: "Wszystkie artykuły", televet: "Televet", about: "O nas", faq: "Pytania i odpowiedzi", pro: "Strefa weterynarza", contact: "Kontakt", dir: "Katalog przychodni", byDep: "Weterynarze według regionu", allTowns: "Wszystkie miasta", seeAlso: "Przeczytaj także", latest: "Najnowsze porady weterynaryjne", account: "Moje konto" },
  nl: { services: "Diensten", video: "Online dierenarts", home: "Dierenarts aan huis", clinic: "Dierenartspraktijk", search: "Dierenarts zoeken", pricing: "Tarieven", animals: "Per diersoort", towns: "Steden", vetIn: "Dierenarts {c}", guides: "Gezondheidsgidsen", allGuides: "Alle artikelen", televet: "Televet", about: "Over ons", faq: "Veelgestelde vragen", pro: "Voor dierenartsen", contact: "Contact", dir: "Praktijkgids", byDep: "Dierenartsen per regio", allTowns: "Alle steden", seeAlso: "Lees ook", latest: "Nieuwste dierenartsadvies", account: "Mijn account" },
};
export const linkCopy = (lang: string) => LINK_COPY[lang.slice(0, 2)] ?? LINK_COPY.en;

const HALF_DAY = 12 * 3600 * 1000;
/** Towns of a country that have clinics in the directory, biggest first. The list is long (thousands of rows):
 *  it is read from the database at most twice a day per server instance, never once per page. */
export const cityCounts = (cc: string): Promise<{ name: string; slug: string; n: number }[]> => kept(`city-counts:${cc.toUpperCase()}`, HALF_DAY, async () => {
  // public data, read with the public key: clinics taken off the directory are not counted, and no secret is needed to build the site.
  // Read page by page: the API returns at most 1,000 rows per request, and a country can have several thousand towns
  // (with a single request the "biggest towns" were only the biggest of the first thousand, in practice names in A to C).
  const { data, error } = await fetchAll<{ name: string; slug: string; directory_listings: { count: number }[] }>((f, t) =>
    publicClient().from("cities").select("name, slug, directory_listings(count)").eq("country", cc.toUpperCase()).order("id").range(f, t) as unknown as PromiseLike<{ data: { name: string; slug: string; directory_listings: { count: number }[] }[] | null; error: { message: string } | null }>);
  if (error) throw error;
  return data.map((c) => ({ name: c.name, slug: c.slug, n: c.directory_listings?.[0]?.count ?? 0 })).filter((c) => c.n > 0).sort((a, b) => b.n - a.n);
});
/** The biggest towns of a country in the directory (by number of clinics). */
export async function topCities(cc: string, n: number): Promise<{ name: string; slug: string }[]> {
  try { return (await cityCounts(cc)).slice(0, n).map(({ name, slug }) => ({ name, slug })); } catch { return []; }
}

export const serviceHref = (base: string, lang: string, k: "video" | "home" | "clinic") => `${base}/${SERVICE_SLUGS[k][lang] ?? SERVICE_SLUGS[k].en}`;
/** Main animal pages shown everywhere. */
export const MAIN_SPECIES = ["dog", "cat", "rabbit", "exotic", "rodent", "bird", "reptile", "equine"];
export const speciesLinks = (base: string, lang: string) => MAIN_SPECIES.map((c) => ({ href: `${base}/${speciesSlug(c, lang)}`, label: pageName(c, lang) }));

const WORDS: Record<string, string[]> = {
  dog: ["chien", "chiot", "cane", "cani", "cucciolo", "perro", "dog", "pies", "psa", "hund", "cão", "cao"], cat: ["chat", "chaton", "gatto", "gatti", "gato", "cat", "kot", "katze", "kitten"],
  rabbit: ["lapin", "coniglio", "conejo", "rabbit", "królik", "kaninchen", "coelho"], rodent: ["hamster", "cobaye", "cochon d'inde", "rongeur", "criceto", "roditor", "rat ", "souris"],
  bird: ["oiseau", "perroquet", "perruche", "uccell", "pappagall", "ave ", "bird"], reptile: ["tortue", "reptile", "serpent", "tartarug", "rettil"], equine: ["cheval", "cavallo", "caballo", "horse", "poney"],
};
const lower = (s: string) => ` ${s.toLowerCase()} `;
/** Which animal an article is about (from its title), if any. */
export function speciesOfPost(p: Pick<Post, "title">): string | null {
  const t = lower(p.title);
  return Object.entries(WORDS).find(([, ws]) => ws.some((w) => t.includes(w)))?.[0] ?? null;
}
/** Articles about an animal (or its category), newest first. */
export function postsAbout(lang: string, species: string[], n: number): Post[] {
  return listPosts(lang).filter((p) => { const s = speciesOfPost(p); return s && species.includes(s); }).slice(0, n);
}
/** Other articles to read after one: same animal first, then the newest. */
export function relatedPosts(lang: string, slug: string, n: number): Post[] {
  const all = listPosts(lang), me = all.find((p) => p.slug === slug), s = me ? speciesOfPost(me) : null;
  const rest = all.filter((p) => p.slug !== slug);
  return [...rest.filter((p) => s && speciesOfPost(p) === s), ...rest.filter((p) => !s || speciesOfPost(p) !== s)].slice(0, n);
}
