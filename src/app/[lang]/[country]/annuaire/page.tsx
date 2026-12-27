import { pick } from "@/lib/pick";
import { areaCopy, regionName, regionsOf } from "@/lib/regions";
import { depSlug } from "@/lib/fr-departments";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { adminClient } from "@/lib/supabase";
import { fetchAll } from "@/lib/fetch-all";
import { builtDirectory, claimedNow, withClaims } from "@/lib/directory-built";
import { kept } from "@/lib/kept";
import { COUNTRIES } from "@/lib/countries";
import { VI } from "@/components/VI";
import { PhotoStrip } from "@/components/PhotoStrip";
import PageHero from "@/components/PageHero";
import { breadcrumbLd, ldJson, organizationLd, pageMetadata, SITE, slugify } from "@/lib/seo";
import { DIR } from "./copy";
import { FR_DEPARTMENTS, frDepartment } from "@/lib/fr-departments";

/** Directory pages show public facts that change rarely: each page is generated on its first visit, kept on the CDN and
 *  refreshed at most once a day, instead of being rebuilt (with its database queries) for every visitor and every crawler. */
export const revalidate = 86400;
export function generateStaticParams() { return []; }
type P = { params: Promise<{ lang: string; country: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, country } = await params; const t = pick(DIR, lang, country);
  return pageMetadata({ title: t.title, description: t.desc, lang, country: country.toUpperCase(), onlyCountry: country.toUpperCase(), path: (l, c) => `/${l}/${c.toLowerCase()}/annuaire` });
}

export default async function DirectoryIndex({ params }: P) {
  const { lang, country } = await params; const cc = country.toUpperCase(), t = pick(DIR, lang, country), base = `/${lang}/${country}`;
  if (!COUNTRIES[cc] || !COUNTRIES[cc].languages.includes(lang)) notFound();
  let rows: { city: string | null; status: string; postal_code: string | null }[] = [];
  // thousands of rows read in pages: once every ten minutes per country, and the last known list if the database does not answer
  try {
    rows = await kept(`annuaire:towns:${cc}`, 10 * 60_000, async () => {
      // from the directory written at build time when it is there: no database read at all
      const dir = await builtDirectory(cc);
      if (dir) return withClaims(dir.all, await claimedNow(cc)).map(({ city, status, postal_code }) => ({ city, status, postal_code }));
      const r = await fetchAll<{ city: string | null; status: string; postal_code: string | null }>((f, t) => adminClient().from("directory_listings").select("city, status, postal_code").eq("country", cc).neq("status", "removed").order("id").range(f, t));
      if (r.error) throw new Error(r.error.message);
      return r.data;
    }, { staleMs: 6 * 3600_000 });
  } catch { /* none yet */ }
  const m = new Map<string, { name: string; n: number; online: number }>();
  for (const r of rows) { if (!r.city) continue; const k = slugify(r.city); const c = m.get(k) ?? { name: r.city, n: 0, online: 0 }; c.n++; if (r.status === "claimed") c.online++; m.set(k, c); }
  const cities = [...m.entries()].sort((a, b) => b[1].online - a[1].online || b[1].n - a[1].n).slice(0, 48);
  // every city of the country stays one click away (crawlable links), grouped by department in France
  const byDep = new Map<string, Map<string, { name: string; n: number }>>();
  for (const r of rows) {
    if (!r.city) continue;
    const d = cc === "FR" ? frDepartment(r.postal_code) ?? "?" : r.city.charAt(0).toUpperCase();
    const g = byDep.get(d) ?? new Map(); const k = slugify(r.city); const c = g.get(k) ?? { name: r.city, n: 0 }; c.n++; g.set(k, c); byDep.set(d, g);
  }
  const deps = [...byDep.entries()].sort(([a], [b]) => a.localeCompare(b, "fr", { numeric: true }));
  return (
    <main className="wrap narrow">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson([organizationLd(), breadcrumbLd([{ name: "Televet", url: `${SITE}${base}/` }, { name: t.back, url: `${SITE}${base}/annuaire` }])]) }} />
      <PageHero>
        <nav aria-label="breadcrumb"><a href={`${base}/`}>Televet</a> › {t.back}</nav>
        <h1>{t.h1}</h1><p className="lead-p">{t.lead}</p>
      </PageHero>
      <PhotoStrip set="a" />
      <h2><span className="h2i"><VI n="pin" size={26} /></span>{t.cities}</h2>
      {cities.length ? <ul className="city-grid">{cities.map(([slug, c]) => (
        <li key={slug}><a href={`${base}/annuaire/${slug}`}><span className="ico" aria-hidden><VI n="clinic" size={34} /></span><span><strong>{c.name}</strong><small>{t.clinics(c.n)}{c.online ? ` · ${c.online} ${t.online.toLowerCase()}` : ""}</small></span></a></li>))}</ul> : <p className="muted">{t.empty}</p>}
      {cc !== "FR" && regionsOf(cc).length > 0 && <section><h2>{areaCopy(lang, cc).byArea}</h2><ul className="link-grid">{regionsOf(cc).map((r) => <li key={r.code}><a href={`${base}/annuaire/departement/${r.slug}`}>{regionName(r, lang)}</a></li>)}</ul></section>}
      {deps.length > 0 && <section className="dir-deps">
        <h2>{cc === "FR" ? (lang === "fr" ? "Toutes les villes, par département" : "Every town, by department") : t.cities}</h2>
        {deps.map(([d, g]) => {
          const list = [...g.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name, lang));
          const n = list.reduce((x, [, c]) => x + c.n, 0);
          return <details key={d}><summary><b>{cc === "FR" ? `${d} · ${FR_DEPARTMENTS[d] ?? d}` : d}</b><small>{t.clinics(n)}</small></summary>
            {cc === "FR" && FR_DEPARTMENTS[d] && ["fr", "en"].includes(lang) && <p><a href={`${base}/annuaire/departement/${depSlug(d)}`}>{lang === "fr" ? `Vétérinaires ${FR_DEPARTMENTS[d]} (${d})` : `Vets in ${FR_DEPARTMENTS[d]} (${d})`} →</a></p>}
            <ul>{list.map(([slug, c]) => <li key={slug}><a href={`${base}/annuaire/${slug}`}>{c.name}</a> <small>({c.n})</small></li>)}</ul></details>;
        })}
      </section>}
    </main>
  );
}
