/**
 * Blog drafts: articles written but not published, waiting for a vet's review (content/blog-drafts).
 * They are shown on pages apart (/<lang>/<country>/blog/brouillons): out of the blog, of the sitemaps and of the
 * search engines, with a notice on every page. The files are written when the site is built (scripts/build-drafts.mjs
 * → public/draft-data) and read here when someone opens a draft: nothing is read from the database.
 * An approved draft becomes an article by moving its file to content/blog (see content/blog-drafts/README.md).
 */
import { kept } from "./kept";

export type DraftRow = [slug: string, title: string, category: string, words: number, versions: number, hash: string];
/** hash: the fingerprint of the draft's file, which a vet's approval is tied to. held: the text quotes an amount by hand (it cannot be approved yet). */
export type Draft = { slug: string; lang: string; title: string; description: string; published: string; modified: string; author: string; category: string; cover: string; versions: Record<string, string>; hash: string; held: boolean; content: string };
export const DRAFT_LANGS = ["fr", "it", "en", "es", "pt", "de", "nl", "pl"];
const SAFE = /^[a-z0-9-]+$/;

type Assets = { fetch(input: Request): Promise<Response> };
/** A file of public/draft-data: through the site's static files on Cloudflare, from the folder anywhere else (local preview, tests). */
async function file<T>(name: string): Promise<T | null> {
  let assets: Assets | null = null;
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    assets = (getCloudflareContext().env as unknown as { ASSETS?: Assets }).ASSETS ?? null;
  } catch { assets = null; }
  if (assets) {
    const r = await assets.fetch(new Request(`https://static.files/draft-data/${name}`));
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`draft-data/${name}: HTTP ${r.status}`);
    return (await r.json()) as T;
  }
  try {
    const fs = await import("node:fs"), path = await import("node:path");
    const f = path.join(process.cwd(), "public", "draft-data", name);
    return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, "utf8")) as T) : null;
  } catch { return null; }
}

/** How many drafts wait in each language ({} when none were built). */
export async function draftCounts(): Promise<Record<string, number>> {
  try { return await kept("drafts:index", 10 * 60_000, async () => (await file<{ counts: Record<string, number> }>("index.json"))?.counts ?? {}); } catch { return {}; }
}
/** The drafts of a language, by category then title. */
export async function draftList(lang: string): Promise<DraftRow[]> {
  if (!DRAFT_LANGS.includes(lang)) return [];
  try { return await kept(`drafts:${lang}`, 10 * 60_000, async () => (await file<DraftRow[]>(`${lang}.json`)) ?? []); } catch { return []; }
}
/** One draft with its text, or null. The address is checked before anything is read: letters, digits and hyphens only. */
export async function readDraft(lang: string, slug: string): Promise<Draft | null> {
  if (!DRAFT_LANGS.includes(lang) || !SAFE.test(slug) || slug.length > 160) return null;
  try { return await file<Draft>(`${lang}/${slug}.json`); } catch { return null; }
}

type Copy = { title: string; lead: string; notice: string; count: (n: number) => string; words: string; all: string; versions: string; onlyThis: string; langs: (n: number) => string; none: string; minutes: string };
/** The few words of these pages, in the eight languages of the site (a vet of any country may be the one who reviews). */
export const DRAFT_COPY: Record<string, Copy> = {
  fr: { title: "Brouillons d'articles", lead: "Ces articles ne sont pas publiés : ils attendent la relecture d'un vétérinaire. Ils n'apparaissent ni dans le blog ni dans les moteurs de recherche.", notice: "Brouillon, non publié. Ce texte n'a pas encore été relu par un vétérinaire.", count: (n) => `${n} brouillon${n > 1 ? "s" : ""}`, words: "mots", all: "Tous les brouillons", versions: "Le même article dans les autres langues", onlyThis: "en français seulement", langs: (n) => `${n} langues`, none: "Aucun brouillon dans cette langue.", minutes: "min de lecture" },
  it: { title: "Bozze degli articoli", lead: "Questi articoli non sono pubblicati: aspettano la rilettura di un veterinario. Non compaiono né nel blog né nei motori di ricerca.", notice: "Bozza, non pubblicata. Questo testo non è ancora stato riletto da un veterinario.", count: (n) => (n === 1 ? "1 bozza" : `${n} bozze`), words: "parole", all: "Tutte le bozze", versions: "Lo stesso articolo nelle altre lingue", onlyThis: "solo in questa lingua", langs: (n) => `${n} lingue`, none: "Nessuna bozza in questa lingua.", minutes: "min di lettura" },
  en: { title: "Article drafts", lead: "These articles are not published: they are waiting for a vet's review. They appear neither in the blog nor in search engines.", notice: "Draft, not published. This text has not been reviewed by a vet yet.", count: (n) => `${n} draft${n === 1 ? "" : "s"}`, words: "words", all: "All drafts", versions: "The same article in the other languages", onlyThis: "in this language only", langs: (n) => `${n} languages`, none: "No draft in this language.", minutes: "min read" },
  es: { title: "Borradores de artículos", lead: "Estos artículos no están publicados: esperan la revisión de un veterinario. No aparecen ni en el blog ni en los buscadores.", notice: "Borrador, sin publicar. Este texto todavía no ha sido revisado por un veterinario.", count: (n) => (n === 1 ? "1 borrador" : `${n} borradores`), words: "palabras", all: "Todos los borradores", versions: "El mismo artículo en los demás idiomas", onlyThis: "solo en este idioma", langs: (n) => `${n} idiomas`, none: "Ningún borrador en este idioma.", minutes: "min de lectura" },
  pt: { title: "Rascunhos de artigos", lead: "Estes artigos não estão publicados: aguardam a revisão de um veterinário. Não aparecem no blog nem nos motores de pesquisa.", notice: "Rascunho, não publicado. Este texto ainda não foi revisto por um veterinário.", count: (n) => (n === 1 ? "1 rascunho" : `${n} rascunhos`), words: "palavras", all: "Todos os rascunhos", versions: "O mesmo artigo nas outras línguas", onlyThis: "apenas nesta língua", langs: (n) => `${n} línguas`, none: "Nenhum rascunho nesta língua.", minutes: "min de leitura" },
  de: { title: "Artikelentwürfe", lead: "Diese Artikel sind nicht veröffentlicht: Sie warten auf die Durchsicht durch eine Tierärztin oder einen Tierarzt. Sie erscheinen weder im Blog noch in Suchmaschinen.", notice: "Entwurf, nicht veröffentlicht. Dieser Text wurde noch nicht tierärztlich geprüft.", count: (n) => (n === 1 ? "1 Entwurf" : `${n} Entwürfe`), words: "Wörter", all: "Alle Entwürfe", versions: "Derselbe Artikel in den anderen Sprachen", onlyThis: "nur in dieser Sprache", langs: (n) => `${n} Sprachen`, none: "Kein Entwurf in dieser Sprache.", minutes: "Min. Lesezeit" },
  nl: { title: "Conceptartikelen", lead: "Deze artikelen zijn niet gepubliceerd: ze wachten op de controle door een dierenarts. Ze staan niet in de blog en niet in zoekmachines.", notice: "Concept, niet gepubliceerd. Deze tekst is nog niet door een dierenarts nagelezen.", count: (n) => (n === 1 ? "1 concept" : `${n} concepten`), words: "woorden", all: "Alle concepten", versions: "Hetzelfde artikel in de andere talen", onlyThis: "alleen in deze taal", langs: (n) => `${n} talen`, none: "Geen concept in deze taal.", minutes: "min leestijd" },
  pl: { title: "Wersje robocze artykułów", lead: "Te artykuły nie są opublikowane: czekają na sprawdzenie przez lekarza weterynarii. Nie ma ich ani na blogu, ani w wyszukiwarkach.", notice: "Wersja robocza, nieopublikowana. Ten tekst nie został jeszcze sprawdzony przez lekarza weterynarii.", count: (n) => (n === 1 ? "1 wersja robocza" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? `${n} wersje robocze` : `${n} wersji roboczych`), words: "słów", all: "Wszystkie wersje robocze", versions: "Ten sam artykuł w innych językach", onlyThis: "tylko w tym języku", langs: (n) => (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? `${n} języki` : `${n} języków`), none: "Brak wersji roboczych w tym języku.", minutes: "min czytania" },
};
// Brazil reads its own Portuguese (AGENTS.md, «Lingue»): pages choose with pick(DRAFT_COPY, lang, country).
DRAFT_COPY["pt-BR"] = { ...DRAFT_COPY.pt, lead: "Estes artigos não estão publicados: aguardam a revisão de um veterinário. Não aparecem no blog nem nos mecanismos de busca.", notice: "Rascunho, não publicado. Este texto ainda não foi revisado por um veterinário.",
  versions: "O mesmo artigo nos outros idiomas", onlyThis: "apenas neste idioma", langs: (n) => `${n} idiomas`, none: "Nenhum rascunho neste idioma." };
/** The name of each language, in itself (the links from one version of a draft to the others). */
export const LANG_NAME: Record<string, string> = { fr: "Français", it: "Italiano", en: "English", es: "Español", pt: "Português", de: "Deutsch", nl: "Nederlands", pl: "Polski" };
