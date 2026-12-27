import { pick } from "@/lib/pick";
import { kept } from "@/lib/kept";
import { builtDirectory, claimedNow, withClaims } from "@/lib/directory-built";
import { areaCopy, countryTowns, regionName, regionsOf } from "@/lib/regions";
import { linkCopy, serviceHref } from "@/lib/site-links";
import { FR_DEPARTMENTS, depSlug, frDepartment } from "@/lib/fr-departments";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { adminClient } from "@/lib/supabase";
import { COUNTRIES } from "@/lib/countries";
import { VI } from "@/components/VI";
import { PhotoStrip } from "@/components/PhotoStrip";
import { breadcrumbLd, ldJson, organizationLd, pageMetadata, SITE, slugify } from "@/lib/seo";
import { DIR } from "../copy";

/** Directory pages show public facts that change rarely: each page is generated on its first visit, kept on the CDN and
 *  refreshed at most once a day, instead of being rebuilt (with its database queries) for every visitor and every crawler. */
export const revalidate = 86400;
export function generateStaticParams() { return []; }
/** Directory by city: /fr/fr/annuaire/lyon — every clinic, with online booking first. */
type P = { params: Promise<{ lang: string; country: string; city: string }> };

/** Asked twice per visit (title, then content) and walked by crawlers: kept ten minutes per server instance, and the
 *  last known result is shown for six hours if the database does not answer. */
const load = async (country: string, city: string) => {
  const cc = country.toUpperCase();
  if (!COUNTRIES[cc]) return null;
  // the directory written at build time answers from memory, without the database (directory-built.ts)
  const dir = await builtDirectory(cc);
  if (dir) return shape(cc, city, withClaims(dir.byTown.get(city) ?? [], await claimedNow(cc)), await countryTowns(cc));
  return kept(`dir:town:${cc}:${city}`, 10 * 60_000, () => read(cc, city), { staleMs: 6 * 3600_000 }).catch(() => null);
};
type Row = { id: string; name: string; address: string | null; postal_code: string | null; city: string | null; status: string; slug: string; practice_id: string | null; source: string | null };
/** What the page shows for a town: its clinics (those bookable on Televet first), its name and the area above it. */
function shape(cc: string, city: string, rows: Row[], towns: Awaited<ReturnType<typeof countryTowns>>) {
  const list = rows.slice().sort((a, b) => Number(b.status === "claimed") - Number(a.status === "claimed"));
  const town = towns.find((t) => t.slug === city) ?? null;
  if (!list.length && !town) return null;
  const region = cc === "FR" ? null : regionsOf(cc).find((r) => r.code === town?.region) ?? null;
  const dep = cc === "FR" ? frDepartment(list.find((x) => x.postal_code)?.postal_code ?? null) : null;
  return { cc, list, cityName: list[0]?.city ?? town?.name ?? city, region, dep: dep && FR_DEPARTMENTS[dep] ? dep : null };
}
/** Without the built directory (local development, a build that could not read the database): from the database. */
async function read(cc: string, city: string) {
  const db = adminClient();
  const { data: c } = await db.from("cities").select("id, name").eq("country", cc).eq("slug", city).maybeSingle();
  // narrow on the server (a country holds thousands of clinics), then keep exact matches of the city slug
  const pattern = c?.name ?? city.replace(/-/g, "%");
  const { data } = await db.from("directory_listings").select("id, name, address, postal_code, city, status, slug, practice_id, source")
    .eq("country", cc).neq("status", "removed").ilike("city", pattern).order("name").limit(1000);
  return shape(cc, city, ((data ?? []) as Row[]).filter((d) => slugify(d.city ?? "") === city), await countryTowns(cc));
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, country, city } = await params; const t = pick(DIR, lang, country);
  const d = await load(country, city);
  if (!d) return {};
  return pageMetadata({ title: d.list.length ? `${t.h1} — ${d.cityName} (${d.list.length}) | Televet` : `${linkCopy(lang, country).vetIn.replace("{c}", d.cityName)} | Televet`, description: d.list.length ? `${t.clinics(d.list.length)} · ${d.cityName}. ${t.desc}` : areaCopy(lang, country).soon(d.cityName), lang, country: d.cc, onlyCountry: d.cc, index: true, path: (l, c) => `/${l}/${c.toLowerCase()}/annuaire/${city}` });
}

export default async function DirectoryCity({ params }: P) {
  const { lang, country, city } = await params; const t = pick(DIR, lang, country);
  const d = await load(country, city);
  if (!d || !COUNTRIES[d.cc].languages.includes(lang)) notFound();
  const A = areaCopy(lang, country), L = linkCopy(lang, country);
  const up = d.region ? { href: `/${lang}/${country}/annuaire/departement/${d.region.slug}`, name: regionName(d.region, lang) } : d.dep && ["fr", "en"].includes(lang) ? { href: `/${lang}/${country}/annuaire/departement/${depSlug(d.dep)}`, name: `${FR_DEPARTMENTS[d.dep]} (${d.dep})` } : null;
  const base = `${SITE}/${lang}/${country}`, rel = `/${lang}/${country}`;
  const ld = [organizationLd(), breadcrumbLd([{ name: "Televet", url: `${base}/` }, { name: t.back, url: `${base}/annuaire` }, { name: d.cityName, url: `${base}/annuaire/${city}` }]),
    { "@context": "https://schema.org", "@type": "ItemList", itemListElement: d.list.map((x, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "VeterinaryCare", name: x.name, address: { "@type": "PostalAddress", streetAddress: x.address, postalCode: x.postal_code, addressLocality: x.city, addressCountry: d.cc } } })) }];
  return (
    <main className="wrap narrow">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(ld) }} />
      <nav aria-label="breadcrumb"><a href={`${rel}/`}>Televet</a> › <a href={`${rel}/annuaire`}>{t.back}</a> › {up && <><a href={up.href}>{up.name}</a> › </>}{d.cityName}</nav>
      <h1>{d.list.length && DIR[lang] ? `${t.h1} · ${d.cityName}` : L.vetIn.replace("{c}", d.cityName)}</h1><p className="lead-p">{d.list.length ? t.clinics(d.list.length) : A.soon(d.cityName)}</p>
      <p className="link-row"><a className="btn" href={serviceHref(rel, lang, "video")}>{L.video}</a> <a className="btn btn-quiet" href={serviceHref(rel, lang, "home")}>{L.home} →</a>{up && <a className="btn btn-quiet" href={up.href}>{L.vetIn.replace("{c}", up.name)} →</a>}</p>
      <PhotoStrip set="b" />
      <ul className="vet-list">{d.list.map((x) => (
        <li key={x.id} className={x.status === "claimed" ? "is-online" : ""}>
          <span className="ico" aria-hidden><VI n={x.status === "claimed" ? "pawHeart" : "clinic"} size={34} /></span>
          <div><h3><a href={`${rel}/annuaire/${city}/${x.slug}`}>{x.name}</a></h3>
            <small>{[x.address, x.postal_code, x.city].filter(Boolean).join(", ")}</small>
            <p className={x.status === "claimed" ? "ok-p" : "muted-p"}>{x.status === "claimed" ? t.online : `${t.offline} · ${t.claim}`}</p></div>
          {x.status === "claimed" && <a className="btn btn-ghost" href={`${rel}/reserver/${x.slug}`}>{t.book}</a>}
        </li>))}</ul>
      {d.list.some((x) => x.source === "osm") && <p style={{ fontSize: 12 }}>{t.osm}</p>}
    </main>
  );
}
