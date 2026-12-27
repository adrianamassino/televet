import type { Metadata } from "next";
import { COUNTRIES, UNLISTED } from "./countries";

/** Never ends with a slash: links are built as `${SITE}/path`, and "https://televet.co/" would give "https://televet.co//fr/fr" in canonical tags and sitemaps. */
export const SITE = (process.env.APP_URL || "https://televet.co").replace(/\/+$/, "");
/** The public address of the site. While the site lives somewhere else (app.televet.co, *.netlify.app), nothing is
 *  indexable: robots.txt blocks crawlers and every page carries X-Robots-Tag noindex (see next.config), so the new blog
 *  does not compete with the old site until the domain moves. */
export const CANONICAL_HOST = "https://televet.co";
export const INDEXABLE = SITE.replace(/\/$/, "") === CANONICAL_HOST;

export const SERVICE_SLUGS: Record<"home" | "video" | "clinic", Record<string, string>> = {
  home: { fr: "veterinaire-a-domicile", it: "veterinario-a-domicilio", en: "home-visit-vet", es: "veterinario-a-domicilio", pt: "veterinario-ao-domicilio", de: "tierarzt-hausbesuch", pl: "weterynarz-z-dojazdem", nl: "dierenarts-aan-huis" },
  video: { fr: "teleconsultation-veterinaire", it: "veterinario-online", en: "online-vet", es: "veterinario-online", pt: "veterinario-online", de: "online-tierarzt", pl: "weterynarz-online", nl: "online-dierenarts" },
  clinic: { fr: "clinique-veterinaire", it: "clinica-veterinaria", en: "vet-clinic", es: "clinica-veterinaria", pt: "clinica-veterinaria", de: "tierarztpraxis", pl: "klinika-weterynaryjna", nl: "dierenartspraktijk" },
};

/** Country whose URL is the canonical one for a blog language: an article exists once per language and is served in every
 *  country of that language with the same text, so one URL carries the ranking and the others point to it. Same map as the
 *  Wix redirects in next.config. */
export const BLOG_HOME: Record<string, string> = { fr: "FR", it: "IT", es: "ES", pt: "PT", en: "GB", pl: "PL", de: "DE", nl: "BE" };
export function blogCanonicalCountry(lang: string, live?: string[]): string {
  const home = BLOG_HOME[lang];
  if (home && (!live || live.includes(home))) return home;
  return live?.[0] ?? home ?? "FR";
}
export const blogUrl = (lang: string, country: string, slug?: string) => `${SITE}/${lang}/${country.toLowerCase()}/blog${slug ? `/${encodeURI(slug)}` : ""}`;

export function serviceFromSlug(lang: string, slug: string) {
  return (Object.keys(SERVICE_SLUGS) as ("home" | "video" | "clinic")[]).find((k) => SERVICE_SLUGS[k][lang] === slug);
}

/**
 * Letters that have no accent to drop: without this «Wrocław» became «wroc-aw» and «Gießen» «gie-en» (found on 27/12,
 * before Poland, Germany and Austria entered the directory). œ and æ are left as they were on purpose: a dozen French
 * towns already have their address on the site with them («vand-uvre-les-nancy»), and an address is never changed.
 */
const PLAIN: Record<string, string> = { "ł": "l", "ß": "ss", "ø": "o", "đ": "d", "ı": "i" };
export const slugify = (x: string) => x.toLowerCase().replace(/[łßøđı]/g, (c) => PLAIN[c]).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** All locale combinations put forward, as hreflang codes (e.g. "fr-FR", "es-AR"): every country but the unlisted ones. */
export function localeCombos(onlyCountry?: string) {
  return Object.values(COUNTRIES)
    .filter((c) => !UNLISTED.has(c.code) && (!onlyCountry || c.code === onlyCountry))
    .flatMap((c) => c.languages.map((l) => ({ lang: l, country: c.code, hreflang: `${l}-${c.code}` })));
}

/** canonical + reciprocal hreflang alternates for a page (+ x-default on the home page only). */
export function alternates(lang: string, country: string, pathFor: (lang: string, country: string) => string, onlyCountry?: string): Metadata["alternates"] {
  const languages: Record<string, string> = {};
  for (const c of localeCombos(onlyCountry)) languages[c.hreflang] = `${SITE}${pathFor(c.lang, c.country)}`;
  // x-default only for pages that exist in every country: it points to "/", which sends each visitor to their country and language.
  // A page of one country has no global version, so no x-default.
  if (!onlyCountry && pathFor("fr", "FR").replace(/\/$/, "") === "/fr/fr") languages["x-default"] = `${SITE}/`;
  return { canonical: `${SITE}${pathFor(lang, country)}`, languages };
}

export function pageMetadata(p: { title: string; description: string; lang: string; country: string; path: (l: string, c: string) => string; image?: string; onlyCountry?: string; index?: boolean }): Metadata {
  const url = `${SITE}${p.path(p.lang, p.country)}`;
  return {
    title: p.title,
    description: p.description,
    alternates: alternates(p.lang, p.country, p.path, p.onlyCountry),
    robots: p.index === false ? { index: false, follow: false } : UNLISTED.has(p.country.toUpperCase()) ? { index: false, follow: true } : { index: true, follow: true, "max-image-preview": "large" },
    openGraph: { title: p.title, description: p.description, url, siteName: "Televet", locale: `${p.lang}_${p.country}`, type: "website", images: [{ url: p.image ?? `${SITE}/og/televet-${p.lang}.jpg`, width: 1200, height: 630, alt: p.title }] },
    twitter: { card: "summary_large_image", title: p.title, description: p.description },
  };
}

// ---------------------------------------------------------------- JSON-LD
export const organizationLd = () => ({
  "@context": "https://schema.org", "@type": "Organization", name: "Televet", url: SITE, logo: `${SITE}/logo.png`, email: "contact@televet.co",
  address: { "@type": "PostalAddress", streetAddress: "Station F", postalCode: "75013", addressLocality: "Paris", addressCountry: "FR" },
  sameAs: ["https://www.facebook.com/televet.co/", "https://www.linkedin.com/company/televetfrance", "https://www.instagram.com/televet.co/"],
});

export const faqLd = (items: { q: string; a: string }[]) => ({
  "@context": "https://schema.org", "@type": "FAQPage",
  mainEntity: items.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })),
});

export const breadcrumbLd = (items: { name: string; url: string }[]) => ({
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: items.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.name, item: x.url })),
});

/** A picture kept with the site ("/photos/vets/x.webp") as a full address, for whatever reads it outside a page of the
 *  site (the mobile apps, structured data). Full addresses pass through unchanged. */
export const absUrl = (u: string | null | undefined): string | undefined => !u ? undefined : /^https?:\/\//i.test(u) ? u : `${SITE}${u.startsWith("/") ? "" : "/"}${u}`;

export const veterinaryCareLd = (p: { name: string; url: string; description?: string; address?: string; postalCode?: string; city?: string; country: string; phone?: string; languages?: string[]; image?: string; zones?: string[] }) => ({
  "@context": "https://schema.org", "@type": "VeterinaryCare", name: p.name, url: p.url, description: p.description, image: absUrl(p.image), telephone: p.phone,
  address: p.address ? { "@type": "PostalAddress", streetAddress: p.address, postalCode: p.postalCode, addressLocality: p.city, addressCountry: p.country } : undefined,
  knowsLanguage: p.languages, areaServed: p.zones?.length ? p.zones : undefined, // postal codes or places served, as plain text
});

/** Safe JSON-LD for a <script type="application/ld+json"> (escapes "<"). */
export const ldJson = (data: unknown) => JSON.stringify(data).replace(/</g, "\\u003c");
