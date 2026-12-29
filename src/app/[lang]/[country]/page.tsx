import { MENU } from "@/lib/site-copy";
import { HomeCare } from "./HomeCare";
import { areaCopy, regionName, regionsOf } from "@/lib/regions";
import { pick } from "@/lib/pick";
import { faqWithPrices } from "@/lib/faq";
import { kept } from "@/lib/kept";
import { SPECIALTIES_FR } from "./specialties-fr";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Globe, Activity, ArrowRight, Brain, BookOpen, ChevronDown, CircleCheck, Leaf, MapPin, Salad, Siren, Hospital, House, Rabbit, Search, Stethoscope, Video, HeartPulse, PawPrint } from "lucide-react";
import { adminClient } from "@/lib/supabase";
import { COUNTRIES } from "@/lib/countries";
import { breadcrumbLd, faqLd, ldJson, organizationLd, pageMetadata, SITE } from "@/lib/seo";
import { DIR } from "./annuaire/copy";
import { slugify } from "@/lib/seo";
import { FOCUS, HOME } from "./home-copy";
import { ABOUT } from "./about-copy";
import { TV } from "./tv-copy";
import "./home-brand.css";
import "./home-light.css";
import { PHOTO_ALT } from "@/lib/photo-alt";
import { HOME_LIGHT } from "./home-light-copy";
import { DEP_CODES, FR_DEPARTMENTS, depSlug } from "@/lib/fr-departments";
import { cityCounts, linkCopy } from "@/lib/site-links";
import { blogLanguages, listPosts } from "@/lib/blog";
import { SPECIES_PAGES, pageName } from "@/lib/species";
import { speciesSlug } from "@/lib/species";
import { SERVICE_SLUGS } from "@/lib/seo";
import PlaceInput from "@/components/PlaceInput";
import { searchTowns } from "@/lib/search-towns";

/** Home: rendered on request, so a vet who joins or is taken offline shows at once. It costs two short reads
 *  (six vets; the towns list is kept in memory, see cityCounts). On Cloudflare a page built ahead could only change
 *  with the next publication: fine for articles, wrong for the list of vets. */
export const dynamic = "force-dynamic";
type P = { params: Promise<{ lang: string; country: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, country } = await params; const t = pick(HOME, lang, country);
  return pageMetadata({ title: t.title, description: t.desc, lang, country: country.toUpperCase(), path: (l, c) => `/${l}/${c.toLowerCase()}` });
}

export default async function OwnerHome({ params }: P) {
  const { lang, country } = await params; const cc = country.toUpperCase(), t = pick(HOME, lang, country);
  if (!COUNTRIES[cc] || !COUNTRIES[cc].languages.includes(lang)) notFound();
  const base = `/${lang}/${country}`;
  let vets: { id: string; name: string; slug: string; kind: string; headline: string | null; address: string | null }[] = [];
  // read once a minute per country (the page is asked far more often than vets change), last known list if the database does not answer
  try {
    vets = await kept(`home:vets:${cc}`, 60_000, async () => {
      const { data, error } = await adminClient().from("practices").select("id, name, slug, kind, headline, address").eq("country", cc).eq("published", true).order("featured_rank", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(6);
      if (error) throw new Error(error.message);
      return data ?? [];
    }, { staleMs: 15 * 60_000, shared: true });
  } catch { /* no data yet */ }
  let cities: { slug: string; name: string; n: number }[] = [];
  try { cities = (await cityCounts(cc)).slice(0, 12); } catch { /* none */ }
  const D = pick(DIR, lang, country), F = pick(FOCUS, lang, country);
  const A = pick(ABOUT, lang, country), TVc = pick(TV, lang, country);
  const faqItems = lang === "fr" ? (await faqWithPrices("fr", cc)).items : A.faq;   // prices in the answers: those vets really offer in this country
  const question = (x: { q: string; a: string }) => (
    <details className="more-fold" key={x.q}>
      <summary>{x.q}<ChevronDown aria-hidden /></summary><p>{x.a}</p>
    </details>
  );
  const alt = pick(PHOTO_ALT, lang, country);
  const L = pick(HOME_LIGHT, lang, country);
  const LK = linkCopy(lang, country), latest = blogLanguages().includes(lang) ? listPosts(lang).slice(0, 12) : [];
  return (
    <main lang={lang} className="tv tl">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson([{ "@context": "https://schema.org", "@type": "WebSite", name: "Televet", alternateName: ["Televet.co", "televet.co"], url: `${SITE}/` }, organizationLd(), breadcrumbLd([{ name: "Televet", url: `${SITE}${base}` }]), faqLd(A.faq), ...(["home", "video"] as const).map((k) => ({ "@context": "https://schema.org", "@type": "Service", name: (pick(FOCUS, lang, country))[k].h, description: (FOCUS[lang] ?? FOCUS.en)[k].p, serviceType: k === "home" ? "Veterinary home visit" : "Veterinary telemedicine", provider: { "@type": "Organization", name: "Televet", url: SITE }, areaServed: { "@type": "Country", name: COUNTRIES[cc].code }, url: `${SITE}${base}/${SERVICE_SLUGS[k][lang] ?? SERVICE_SLUGS[k].en}` }))]) }} />
      <HomeCare lang={lang} country={country} copy={L} heroAlt={alt.hero} />

      <div className="care home-more">
        <section className="more-wrap more-duo more-intro" aria-labelledby="tm-h">
          <div>
            <h2 id="tm-h">{TVc.tm[0]}<em>{TVc.tm[1]}</em>{TVc.tm[2]}</h2>
            <p>{TVc.tmp}</p>
            <a className="care-link" href="#consult">{TVc.discover}<ArrowRight aria-hidden /></a>
          </div>
          <img src="/brand/care.webp" alt="" width={1536} height={1024} loading="lazy" />
        </section>

        <section id="consult" className="more-band" aria-labelledby="svc-h">
          <div className="more-wrap">
            <h2 id="svc-h">{F.title}</h2>
            <div className="more-grid">
              {(["video", "home"] as const).map(k => (
                <article key={k}>
                  <img src={`/photos/${k === "home" ? "vet-family" : "vet-white-cat"}.jpg`}
                    alt={k === "home" ? alt.family : alt.kitten} width={1100} height={734} loading="lazy" />
                  <div>
                    <h3>{k === "video" ? <Video aria-hidden /> : <House aria-hidden />}{F[k].h}</h3>
                    <p>{F[k].p}</p>
                    <ul className="more-checks">{F[k].pts.map(x => <li key={x}><CircleCheck aria-hidden />{x}</li>)}</ul>
                    <a className="care-link" href={`${base}/${SERVICE_SLUGS[k][lang] ?? SERVICE_SLUGS[k].en}`}>{F[k].cta}<ArrowRight aria-hidden /></a>
                  </div>
                </article>
              ))}
            </div>
            <a className="care-clinic" href={`${base}/${SERVICE_SLUGS.clinic[lang] ?? SERVICE_SLUGS.clinic.en}`}>
              <Hospital aria-hidden />{F.clinic}<ArrowRight aria-hidden />
            </a>
            <details className="more-fold">
              <summary><PawPrint aria-hidden />{A.specH}<ChevronDown aria-hidden /></summary>
              <p>{A.specLead}</p>
              <ul className="more-list">{A.spec.map((x, i) => {
                const Icon = [Siren, Salad, Brain, Leaf, Rabbit, Activity][i] ?? Stethoscope;
                return <li key={x.t}><Icon aria-hidden /><div><h3>{x.t}</h3><p>{x.d}</p></div></li>;
              })}</ul>
            </details>
            {lang === "fr" && <details className="more-fold">
              <summary id="spec-h"><HeartPulse aria-hidden />Les domaines du téléconseil<ChevronDown aria-hidden /></summary>
              <p>Leur bien-être, notre passion. Des vétérinaires partenaires pour chaque besoin, en téléconseil.</p>
              <ul className="more-list">{SPECIALTIES_FR.map(x => <li key={x.t}>
                <Stethoscope aria-hidden /><div><h3>{x.t}</h3><p>{x.d}</p><a href={`${base}/recherche?type=video`}>Prendre RDV <ArrowRight aria-hidden /></a></div>
              </li>)}</ul>
            </details>}
          </div>
        </section>

        <section className="more-wrap more-vets" aria-labelledby="vets-h">
          <h2 id="vets-h">{t.vets}</h2>
          <form action={`${base}/recherche`} method="get" role="search" aria-label={t.go}>
            <div className="more-modes" role="radiogroup" aria-label={TVc.ha}>
              {(["video", "home", "clinic"] as const).map(k => {
                const Icon = { home: House, video: Video, clinic: Hospital }[k];
                return <label key={k}>
                  <input type="radio" name="type" value={k} defaultChecked={k === "home"} />
                  <span><Icon aria-hidden />{t.tabs[k]}</span>
                </label>;
              })}
            </div>
            <div className="care-location">
              <label><MapPin aria-hidden />
                <PlaceInput placeholder={t.ph} country={country} lang={lang} towns={searchTowns(country)} />
              </label>
              <button type="submit"><Search aria-hidden />{t.go}</button>
            </div>
          </form>
          {vets.length ? <>
            <ul className="more-profiles">{vets.map(v => (
              <li key={v.id}>
                <Stethoscope aria-hidden />
                <h3><a href={`${base}/veterinaire/${v.slug}`}>{v.name}</a></h3>
                <small>{t.kind[v.kind] ?? t.kind.vet}{v.address ? ` · ${v.address}` : ""}</small>
                {v.headline && <p>{v.headline}</p>}
                <a className="care-link" href={`${base}/reserver/${v.slug}`}>{t.book}<ArrowRight aria-hidden /></a>
              </li>
            ))}</ul>
            <a className="more-arrow" href={`${base}/recherche`}>{t.all}<ArrowRight aria-hidden /></a>
          </> : <p>{t.none}</p>}
        </section>

        <section className="more-band more-story" aria-labelledby="why-h">
          <div className="more-wrap">
            <div className="more-duo">
              <div>
                <strong>{L.whyEyebrow}</strong>
                <h2 id="why-h">{L.whyH}</h2>
                <ul className="more-checks">{L.pts.map(x => <li key={x}><CircleCheck aria-hidden />{x}</li>)}</ul>
                <a className="more-arrow" href="#about-h">{L.more}<ArrowRight aria-hidden /></a>
              </div>
              <figure>
                <img src="/brand/world.svg" alt="" loading="lazy" width={900} height={440} />
                <figcaption><Globe aria-hidden />{L.avail} <strong>{Object.keys(COUNTRIES).length}</strong> {L.countries}</figcaption>
              </figure>
            </div>
            <div id="about-h">
              <h2>{A.aboutH}</h2>
              <div>{A.about.map(x => <p key={x}>{x}</p>)}</div>
            </div>
          </div>
        </section>

        <section className="more-wrap more-faq" aria-labelledby="faq-h">
          <h2 id="faq-h">{A.faqH}</h2>
          <div>
            {faqItems.slice(0, 6).map(question)}
            {faqItems.length > 6 && <details className="more-fold more-questions">
              <summary>{lang === "fr" ? "Autres questions" : A.faqH} ({faqItems.length - 6})<ChevronDown aria-hidden /></summary>
              {faqItems.slice(6).map(question)}
            </details>}
          </div>
        </section>

        <section className="more-band more-dir" aria-labelledby="dir-h">
          <div className="more-wrap">
            <h2 id="dir-h">{D.h1}</h2><p>{D.lead}</p>
            {cities.length > 0 && <ul className="more-towns">{cities.map(c => <li key={c.slug}>
              <a href={`${base}/annuaire/${c.slug}`}><MapPin aria-hidden />{c.name}</a>
            </li>)}</ul>}
            <a className="care-link" href={`${base}/annuaire`}>{D.all ?? D.h1}<ArrowRight aria-hidden /></a>
            {cc === "FR" && lang === "fr" && <details className="more-fold">
              <summary><MapPin aria-hidden />{LK.byDep}<ChevronDown aria-hidden /></summary>
              <ul className="more-links">{DEP_CODES.map(c => <li key={c}><a href={`${base}/annuaire/departement/${depSlug(c)}`}>Vétérinaire {FR_DEPARTMENTS[c]} ({c})</a></li>)}</ul>
            </details>}
            {cc !== "FR" && regionsOf(cc).length > 0 && <details className="more-fold">
              <summary><MapPin aria-hidden />{areaCopy(lang, cc).byArea}<ChevronDown aria-hidden /></summary>
              <ul className="more-links">{regionsOf(cc).map(r => <li key={r.code}><a href={`${base}/annuaire/departement/${r.slug}`}>{LK.vetIn.replace("{c}", regionName(r, lang))}</a></li>)}</ul>
            </details>}
            <details className="more-fold">
              <summary><PawPrint aria-hidden />{LK.animals}<ChevronDown aria-hidden /></summary>
              <ul className="more-links">{[...SPECIES_PAGES].map(c => <li key={c}><a href={`${base}/${speciesSlug(c, lang)}`}>{pageName(c, lang)}</a></li>)}</ul>
            </details>
          </div>
        </section>

        {latest.length > 0 && <section className="more-wrap more-guides" aria-labelledby="guides-h">
          <h2 id="guides-h">{LK.latest}</h2>
          <ul>{latest.slice(0, 3).map(p => <li key={p.slug}>
            <a href={`${base}/blog/${encodeURIComponent(p.slug)}`}>
              {p.cover.startsWith("/blog/") ? <img src={p.cover} alt="" loading="lazy" /> : <BookOpen aria-hidden />}
              <h3>{p.title}</h3><ArrowRight aria-hidden />
            </a>
          </li>)}</ul>
          {latest.length > 3 && <details className="more-fold">
            <summary><BookOpen aria-hidden />{LK.latest} (+{latest.length - 3})<ChevronDown aria-hidden /></summary>
            <ul className="more-links">{latest.slice(3).map(p => <li key={p.slug}><a href={`${base}/blog/${encodeURIComponent(p.slug)}`}>{p.title}</a></li>)}</ul>
          </details>}
          <a className="more-arrow" href={`${base}/blog`}>{LK.allGuides}<ArrowRight aria-hidden /></a>
        </section>}

        <section className="more-finish" aria-labelledby="fin-h">
          <PawPrint aria-hidden />
          <h2 id="fin-h">{TVc.finalH}</h2><p>{TVc.finalP}</p>
          <a className="care-link" href={`${base}/recherche`}>{pick(MENU, lang, country).book}<ArrowRight aria-hidden /></a>
          <p><a href={`${base}/pro`}>{t.pro} {t.proBtn}</a> · <a href="mailto:contact@televet.co">{A.contactBtn}</a></p>
        </section>
      </div>
    </main>
  );
}
