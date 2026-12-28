import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { adminClient } from "@/lib/supabase";
import { COUNTRIES } from "@/lib/countries";
import { kept } from "@/lib/kept";
import { townHasService } from "@/lib/city-services";
import { builtDirectory, claimedNow, publishedPractices } from "@/lib/directory-built";
import { ClaimListing } from "@/components/ClaimListing";
import { breadcrumbLd, ldJson, organizationLd, pageMetadata, SERVICE_SLUGS, SITE, slugify } from "@/lib/seo";
import { DIR } from "../../copy";
import { brazilian } from "@/lib/brazilian";
import { voseo } from "@/lib/voseo";
import { pick } from "@/lib/pick";

/** Directory pages show public facts that change rarely: each page is generated on its first visit, kept on the CDN and
 *  refreshed at most once a day, instead of being rebuilt (with its database queries) for every visitor and every crawler. */
export const revalidate = 86400;
export function generateStaticParams() { return []; }
/** One clinic of the directory: /fr/fr/annuaire/lyon/clinique-veterinaire-x-lyon-12345. Public facts only, with their source. */
type P = { params: Promise<{ lang: string; country: string; city: string; listing: string }> };

const L: Record<string, Record<string, string>> = {
  fr: { unclaimed: "Fiche non revendiquée", source: "Source : base SIRENE de l'INSEE (données publiques), vérifiée le", map: "Plan", nearby: "Vétérinaires réservables en ligne à", others: "Autres cliniques à", title: "{n} à {c} : adresse et plan", desc: "{n}, clinique vétérinaire à {c} ({a}). Adresse, plan et vétérinaires de {c} réservables en ligne sur Televet.", home: "Vétérinaire à domicile à", clinic: "Cliniques réservables à" },
  en: { unclaimed: "Unclaimed listing", source: "Source: INSEE SIRENE register (public data), checked on", map: "Map", nearby: "Vets bookable online in", others: "Other clinics in", title: "{n} in {c}: address and map", desc: "{n}, vet clinic in {c} ({a}). Address, map and vets in {c} you can book online on Televet.", home: "Home visit vets in", clinic: "Bookable clinics in" },
  it: { unclaimed: "Scheda non rivendicata", source: "Fonte: registro SIRENE dell'INSEE (dati pubblici), verificata il", map: "Mappa", nearby: "Veterinari prenotabili online a", others: "Altre cliniche a", title: "{n} a {c}: indirizzo e mappa", desc: "{n}, clinica veterinaria a {c} ({a}). Indirizzo, mappa e veterinari di {c} prenotabili online su Televet.", home: "Veterinario a domicilio a", clinic: "Cliniche prenotabili a" },
  es: { unclaimed: "Ficha no reclamada", source: "Fuente: registro SIRENE del INSEE (datos públicos), verificada el", map: "Mapa", nearby: "Veterinarios con reserva online en", others: "Otras clínicas en", title: "{n} en {c}: dirección y mapa", desc: "{n}, clínica veterinaria en {c} ({a}). Dirección, mapa y veterinarios de {c} con reserva online en Televet.", home: "Veterinario a domicilio en", clinic: "Clínicas con reserva online en" },
  pl: { unclaimed: "Profil jeszcze nieprzejęty", source: "Źródło: rejestr SIRENE INSEE (dane publiczne), sprawdzono", map: "Mapa", nearby: "Weterynarze z rezerwacją online –", others: "Inne kliniki –", title: "{n}, {c}: adres i mapa", desc: "{n}, klinika weterynaryjna, {c} ({a}). Adres, mapa i weterynarze z rezerwacją online w Televet.", home: "Weterynarz z dojazdem do domu –", clinic: "Kliniki z rezerwacją online –" },
  pt: { unclaimed: "Ficha não reivindicada", source: "Fonte: base SIRENE do INSEE (dados públicos), verificada em", map: "Mapa", nearby: "Veterinários com marcação online em", others: "Outras clínicas em", title: "{n} em {c}: morada e mapa", desc: "{n}, clínica veterinária em {c} ({a}). Morada, mapa e veterinários de {c} com marcação online na Televet.", home: "Veterinário ao domicílio em", clinic: "Clínicas com marcação online em" },
  de: { unclaimed: "Eintrag noch nicht übernommen", source: "Quelle: SIRENE-Register des INSEE (öffentliche Daten), geprüft am", map: "Karte", nearby: "Online buchbare Tierärzte in", others: "Weitere Praxen in", title: "{n} in {c}: Adresse und Karte", desc: "{n}, Tierarztpraxis in {c} ({a}). Adresse, Karte und online buchbare Tierärzte in {c} bei Televet.", home: "Tierarzt für Hausbesuche in", clinic: "Online buchbare Praxen in" },
  nl: { unclaimed: "Vermelding nog niet geclaimd", source: "Bron: SIRENE-register van het INSEE (openbare gegevens), gecontroleerd op", map: "Kaart", nearby: "Online te boeken dierenartsen in", others: "Andere praktijken in", title: "{n} in {c}: adres en kaart", desc: "{n}, dierenartspraktijk in {c} ({a}). Adres, kaart en online te boeken dierenartsen in {c} op Televet.", home: "Dierenarts aan huis in", clinic: "Online te boeken praktijken in" },
};
L["pt-BR"] = brazilian(L.pt); L["es-AR"] = voseo(L.es);

/** The page is asked twice per visit (title, then content) and many times by crawlers: its three reads are kept ten
 *  minutes per server instance, and the last known result is shown for six hours if the database does not answer. */
const load = async (country: string, _city: string, listing: string) => {
  const cc = country.toUpperCase();
  if (!COUNTRIES[cc]) return null;
  // the directory written at build time answers from memory, without the database (directory-built.ts)
  const dir = await builtDirectory(cc);
  if (dir) {
    const found = dir.bySlug.get(listing);
    if (!found) return null;
    const claim = (await claimedNow(cc)).get(listing), town = slugify(found.city ?? "");
    const x = { ...found, status: claim ? "claimed" : found.status, practices: claim?.practice ?? null };
    const [practices, homeHere, clinicHere] = await Promise.all([publishedPractices(cc), town ? townHasService(cc, "home", town) : false, town ? townHasService(cc, "clinic", town) : false]);
    return {
      cc, x, townPages: { home: homeHere, clinic: clinicHere },
      others: (dir.byTown.get(town) ?? []).filter((o) => o.id !== found.id).slice(0, 12).map(({ name, slug, city }) => ({ name, slug, city })),
      bookable: practices.filter((p) => town && slugify(p.city ?? "") === town).slice(0, 6).map(({ name, slug }) => ({ name, slug })),
    };
  }
  return kept(`dir:listing:${cc}:${listing}`, 10 * 60_000, () => read(cc, listing), { staleMs: 6 * 3600_000 }).catch(() => null);
};
/** Without the built directory (local development, a build that could not read the database): from the database. */
async function read(cc: string, listing: string) {
  const db = adminClient();
  const { data: x } = await db.from("directory_listings").select("id, name, address, postal_code, city, lat, lng, status, slug, practice_id, source, last_checked_at, updated_at, practices!directory_listings_practice_id_fkey(slug, published)").eq("country", cc).eq("slug", listing).neq("status", "removed").maybeSingle();
  if (!x) return null;
  const town = slugify(x.city ?? "");
  const [{ data: others }, { data: bookable }, homeHere, clinicHere] = await Promise.all([
    db.from("directory_listings").select("name, slug, city").eq("country", cc).eq("city", x.city ?? "").neq("id", x.id).neq("status", "removed").limit(12),
    db.from("practices").select("name, slug").eq("country", cc).eq("published", true).ilike("city", x.city ?? "-").limit(6),
    town ? townHasService(cc, "home", town) : false, town ? townHasService(cc, "clinic", town) : false,
  ]);
  // a link to /{service}/{town} only where that page exists: for most towns it does not, and the dead links sent crawlers to thousands of 404 pages
  return { cc, x, others: others ?? [], bookable: bookable ?? [], townPages: { home: homeHere, clinic: clinicHere } };
}
/** Indexed only with a full public address: otherwise the page is shown but kept out of search engines. */
const indexable = (x: { address: string | null; postal_code: string | null; city: string | null; status: string }) => !!(x.address && x.postal_code && x.city) && x.status !== "removed";

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, country, city, listing } = await params;
  const d = await load(country, city, listing);
  if (!d) return {};
  const t = pick(L, lang.split("-")[0], country), c = d.x.city ?? "";
  return pageMetadata({
    title: `${t.title.replace("{n}", d.x.name).replace("{c}", c)} | Televet`,
    description: t.desc.replace("{n}", d.x.name).replaceAll("{c}", c).replace("{a}", [d.x.address, d.x.postal_code].filter(Boolean).join(", ")),
    lang, country: d.cc, onlyCountry: d.cc, index: indexable(d.x),
    path: (l, cc2) => `/${l}/${cc2.toLowerCase()}/annuaire/${slugify(c)}/${d.x.slug}`,
  });
}

export default async function Listing({ params }: P) {
  const { lang, country, city, listing } = await params;
  const d = await load(country, city, listing);
  if (!d) notFound();
  const { x } = d, rel = `/${lang}/${country}`, base = `${SITE}${rel}`, citySlug = slugify(x.city ?? "");
  const p = x.practices as unknown as { slug: string; published: boolean } | null;
  if (x.status === "claimed" && p?.published) permanentRedirect(`${rel}/veterinaire/${p.slug}`); // the clinic's own page replaces the listing
  if (citySlug && city !== citySlug) permanentRedirect(`${rel}/annuaire/${citySlug}/${x.slug}`);
  const t = pick(L, lang.split("-")[0], country), dir = pick(DIR, lang, country);
  const addr = [x.address, [x.postal_code, x.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const checked = x.last_checked_at ?? x.updated_at;
  const date = checked ? new Intl.DateTimeFormat(lang, { dateStyle: "long" }).format(new Date(checked)) : "";
  const ld = [organizationLd(), breadcrumbLd([{ name: "Televet", url: `${base}/` }, { name: dir.back, url: `${base}/annuaire` }, { name: x.city ?? "", url: `${base}/annuaire/${citySlug}` }, { name: x.name, url: `${base}/annuaire/${citySlug}/${x.slug}` }]),
    { "@context": "https://schema.org", "@type": "VeterinaryCare", name: x.name, url: `${base}/annuaire/${citySlug}/${x.slug}`,
      address: { "@type": "PostalAddress", streetAddress: x.address ?? undefined, postalCode: x.postal_code ?? undefined, addressLocality: x.city ?? undefined, addressCountry: d.cc },
      ...(x.lat != null && x.lng != null ? { geo: { "@type": "GeoCoordinates", latitude: x.lat, longitude: x.lng } } : {}) }];
  const svc = (k: "home" | "clinic") => SERVICE_SLUGS[k][lang];
  return (
    <main className="wrap narrow directory-profile">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(ld) }} />
      <nav aria-label="breadcrumb"><a href={`${rel}/`}>Televet</a> › <a href={`${rel}/annuaire`}>{dir.back}</a> › <a href={`${rel}/annuaire/${citySlug}`}>{x.city}</a> › {x.name}</nav>
      <header className="directory-heading">
        <h1>{x.name}</h1>
        {addr && <p className="lead-p">{addr}</p>}
        <p><span className="chip wait">{t.unclaimed}</span> <span className="muted-p">{dir.offline}</span></p>
        <a className="btn" href={`${rel}/recherche?type=clinic&q=${encodeURIComponent(x.city ?? "")}`}>{t.nearby} {x.city}</a>
      </header>
      {x.lat != null && x.lng != null && <details className="directory-map"><summary>{t.map}</summary><iframe title={`${t.map} · ${x.name}`} loading="lazy" style={{ width: "100%", height: 280, border: "1px solid var(--line)", borderRadius: 12 }}
        src={`https://www.openstreetmap.org/export/embed.html?bbox=${x.lng - 0.008},${x.lat - 0.005},${x.lng + 0.008},${x.lat + 0.005}&layer=mapnik&marker=${x.lat},${x.lng}`} /></details>}
      {d.bookable.length > 0 && <section style={{ marginTop: 24 }}><h2 style={{ fontSize: 20 }}>{t.nearby} {x.city}</h2>
        <ul>{d.bookable.map((b) => <li key={b.slug}><a href={`${rel}/veterinaire/${b.slug}`}>{b.name}</a></li>)}</ul></section>}
      <p style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
        {svc("home") && citySlug && d.townPages.home && <a href={`${rel}/${svc("home")}/${citySlug}`}>{t.home} {x.city}</a>}
        {svc("clinic") && citySlug && d.townPages.clinic && <a href={`${rel}/${svc("clinic")}/${citySlug}`}>{t.clinic} {x.city}</a>}
      </p>
      <ClaimListing name={x.name} lang={lang} country={country} listingId={x.id} />
      {d.others.length > 0 && <section style={{ marginTop: 24 }}><h2 style={{ fontSize: 20 }}>{t.others} {x.city}</h2>
        <ul>{d.others.map((o) => <li key={o.slug}><a href={`${rel}/annuaire/${citySlug}/${o.slug}`}>{o.name}</a></li>)}</ul></section>}
      <p style={{ fontSize: 12, marginTop: 24 }}>{x.source === "sirene" ? `${t.source} ${date}.` : dir.osm}</p>
    </main>
  );
}
