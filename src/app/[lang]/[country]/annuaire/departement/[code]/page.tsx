import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { adminClient } from "@/lib/supabase";
import { fetchAll } from "@/lib/fetch-all";
import { breadcrumbLd, ldJson, organizationLd, pageMetadata, SITE, slugify } from "@/lib/seo";
import { DEP_CODES, FR_DEPARTMENTS, depSlug, frDepartment } from "@/lib/fr-departments";
import { linkCopy, serviceHref } from "@/lib/site-links";

export const revalidate = 43200;
/** Vets by French department: /fr/fr/annuaire/departement/75-paris — every town of the department with its clinics. */
type P = { params: Promise<{ lang: string; country: string; code: string }> };
const codeOf = (slug: string) => Object.keys(FR_DEPARTMENTS).find((c) => depSlug(c) === slug);

async function load(code: string) {
  // postcodes of a department start with its code (Corsica: 20; overseas: 97x)
  const prefix = code.startsWith("2A") || code.startsWith("2B") ? "20" : code;
  const { data } = await fetchAll<{ city: string | null; postal_code: string | null; status: string }>((f, t) =>
    adminClient().from("directory_listings").select("city, postal_code, status").eq("country", "FR").neq("status", "removed").like("postal_code", `${prefix}%`).order("id").range(f, t));
  const m = new Map<string, { name: string; n: number; online: number }>();
  for (const r of data) { if (!r.city || frDepartment(r.postal_code) !== code) continue; const k = slugify(r.city); const c = m.get(k) ?? { name: r.city, n: 0, online: 0 }; c.n++; if (r.status === "claimed") c.online++; m.set(k, c); }
  return [...m.entries()].sort((a, b) => b[1].n - a[1].n || a[1].name.localeCompare(b[1].name, "fr"));
}
const T = (lang: string, name: string, code: string) => lang === "fr"
  ? { h1: `Vétérinaires ${name} (${code})`, title: `Vétérinaire ${name} (${code}) : cliniques, visio et domicile | Televet`, lead: `Trouvez un vétérinaire dans le département ${name} (${code}) : cliniques ville par ville, vétérinaires à domicile et téléconsultation partout dans le département.`, towns: "Villes du département", clinics: (n: number) => `${n} clinique${n > 1 ? "s" : ""}`, other: "Autres départements", empty: "Aucune clinique répertoriée pour le moment dans ce département. Un vétérinaire en visio peut déjà vous conseiller.", dir: "Annuaire" }
  : { h1: `Vets in ${name} (${code})`, title: `Vets in ${name} (${code}), France | Televet`, lead: `Find a vet in the French department of ${name} (${code}): clinics town by town, home-visit vets and video consultations.`, towns: "Towns of the department", clinics: (n: number) => `${n} clinic${n > 1 ? "s" : ""}`, other: "Other departments", empty: "No clinic listed yet in this department. A vet by video can already advise you.", dir: "Directory" };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, country, code: slug } = await params; const code = codeOf(slug);
  if (!code || country.toUpperCase() !== "FR") return {};
  const t = T(lang, FR_DEPARTMENTS[code], code);
  return pageMetadata({ title: t.title, description: t.lead, lang, country: "FR", onlyCountry: "FR", index: true, path: (l, c) => `/${l}/${c.toLowerCase()}/annuaire/departement/${slug}` });
}

export default async function Department({ params }: P) {
  const { lang, country, code: slug } = await params; const code = codeOf(slug);
  if (!code || country.toUpperCase() !== "FR" || !["fr", "en"].includes(lang)) notFound();
  const name = FR_DEPARTMENTS[code], t = T(lang, name, code), L = linkCopy(lang), base = `/${lang}/${country}`;
  const towns = await load(code).catch(() => []);
  const codes = DEP_CODES;
  return (
    <main className="wrap narrow">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson([organizationLd(), breadcrumbLd([{ name: "Televet", url: `${SITE}${base}/` }, { name: t.dir, url: `${SITE}${base}/annuaire` }, { name: `${name} (${code})`, url: `${SITE}${base}/annuaire/departement/${slug}` }])]) }} />
      <nav aria-label="breadcrumb"><a href={`${base}/`}>Televet</a> › <a href={`${base}/annuaire`}>{t.dir}</a> › {name} ({code})</nav>
      <h1>{t.h1}</h1>
      <p className="lead-p">{t.lead}</p>
      <p className="link-row"><a className="btn" href={serviceHref(base, lang, "video")}>{L.video}</a> <a className="btn btn-quiet" href={serviceHref(base, lang, "home")}>{L.home} →</a></p>
      <h2>{t.towns}</h2>
      {towns.length ? <ul className="link-grid">{towns.map(([s, c]) => <li key={s}><a href={`${base}/annuaire/${s}`}>{L.vetIn.replace("{c}", c.name)}</a> <small>({t.clinics(c.n)})</small></li>)}</ul> : <p className="muted">{t.empty}</p>}
      <h2>{t.other}</h2>
      <ul className="link-grid">{codes.filter((c) => c !== code).map((c) => <li key={c}><a href={`${base}/annuaire/departement/${depSlug(c)}`}>{FR_DEPARTMENTS[c]} ({c})</a></li>)}</ul>
    </main>
  );
}
