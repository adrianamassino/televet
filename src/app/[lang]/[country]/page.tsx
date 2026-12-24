import { areaCopy, regionName, regionsOf } from "@/lib/regions";
import { pick } from "@/lib/pick";
import { faqFor } from "@/lib/faq";
import { SPECIALTIES_FR } from "./specialties-fr";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Activity, Brain, Check, Globe, Hospital, House, Leaf, MapPin, Rabbit, Salad, Search, Siren, Stethoscope, Video } from "lucide-react";
import { adminClient } from "@/lib/supabase";
import { COUNTRIES } from "@/lib/countries";
import { breadcrumbLd, faqLd, ldJson, organizationLd, pageMetadata, SITE } from "@/lib/seo";
import { DIR } from "./annuaire/copy";
import { FOCUS, HOME } from "./home-copy";
import { SITE_PHOTOS, photoSrcSet, photoUrl } from "@/lib/site-photos";
import { ABOUT } from "./about-copy";
import { TV } from "./tv-copy";
import { HOME_LIGHT } from "./home-light-copy";
import { DEP_CODES, FR_DEPARTMENTS, depSlug } from "@/lib/fr-departments";
import { linkCopy } from "@/lib/site-links";
import { blogLanguages, listPosts } from "@/lib/blog";
import { SPECIES_PAGES, SPECIES_LANGS, pageName } from "@/lib/species";
import { MENU } from "@/lib/site-copy";
import { speciesSlug } from "@/lib/species";
import { SERVICE_SLUGS } from "@/lib/seo";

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
  try { const { data } = await adminClient().from("practices").select("id, name, slug, kind, headline, address").eq("country", cc).eq("published", true).order("created_at", { ascending: false }).limit(6); vets = data ?? []; } catch { /* no data yet */ }
  let cities: { slug: string; name: string; n: number }[] = [];
  try {
    const { data } = await adminClient().from("cities").select("name, slug, directory_listings(count)").eq("country", cc).limit(5000);
    cities = ((data ?? []) as unknown as { name: string; slug: string; directory_listings: { count: number }[] }[])
      .map((c) => ({ slug: c.slug, name: c.name, n: c.directory_listings?.[0]?.count ?? 0 })).filter((c) => c.n > 0).sort((a, b) => b.n - a.n).slice(0, 12);
  } catch { /* none */ }
  const D = DIR[lang] ?? DIR.en, F = pick(FOCUS, lang, country);
  const A = pick(ABOUT, lang, country), TVc = pick(TV, lang, country);
  const L = { ...pick(HOME_LIGHT, lang, country), book: pick(MENU, lang, country).book };
  const LK = linkCopy(lang), latest = blogLanguages().includes(lang) ? listPosts(lang).slice(0, 12) : [];
  const svcHref = (k: "home" | "video" | "clinic") => `${base}/${SERVICE_SLUGS[k][lang] ?? SERVICE_SLUGS[k].en}`;
  const SPEC = lang === "fr" ? SPECIALTIES_FR.map((x) => ({ t: x.t, d: x.d })) : A.spec;
  const faqItems = lang === "fr" ? faqFor("fr").items : A.faq;
  return (
    <main className="hm">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson([organizationLd(), breadcrumbLd([{ name: "Televet", url: `${SITE}${base}/` }]), faqLd(A.faq), ...(["home", "video"] as const).map((k) => ({ "@context": "https://schema.org", "@type": "Service", name: (pick(FOCUS, lang, country))[k].h, description: (FOCUS[lang] ?? FOCUS.en)[k].p, serviceType: k === "home" ? "Veterinary home visit" : "Veterinary telemedicine", provider: { "@type": "Organization", name: "Televet", url: SITE }, areaServed: { "@type": "Country", name: COUNTRIES[cc].code }, url: `${SITE}${base}/${SERVICE_SLUGS[k][lang] ?? SERVICE_SLUGS[k].en}` }))]) }} />

      {/* v71 — art direction: search first, the two services as two colour worlds, quiet sections, one signature picture (a video call over a home photo) */}
      <section className="hm-hero" aria-labelledby="hm-h1">
        <div className="hm-wrap hm-hero-grid">
          <div className="hm-hero-copy">
            <h1 id="hm-h1">{t.h1}</h1>
            <p className="hm-lead">{t.lead}</p>
            <form className="hm-search" action={`${base}/recherche`} method="get" role="search" aria-label={t.go}>
              <div className="hm-tabs" role="radiogroup" aria-label={t.go}>{(["home", "video", "clinic"] as const).map((k, i) => { const Ic = { home: House, video: Video, clinic: Hospital }[k]; return <label key={k}><input type="radio" name="type" value={k} defaultChecked={i === 0} /><span><Ic aria-hidden />{t.tabs[k]}</span></label>; })}</div>
              <div className="hm-search-row">
                <label className="hm-field"><MapPin aria-hidden /><input name="q" type="search" placeholder={t.ph} aria-label={t.ph} autoComplete="address-level2" /></label>
                <button className="ui-btn ui-btn-primary" type="submit"><Search aria-hidden />{t.go}</button>
              </div>
            </form>
            <ul className="hm-trust">{t.trust.map((x) => <li key={x}><Check aria-hidden />{x}</li>)}</ul>
          </div>
          <figure className="hm-hero-art" aria-hidden><img src={photoUrl("hero", 1600)} srcSet={photoSrcSet("hero")} sizes="(max-width: 1000px) 100vw, 55vw" alt="" width={1600} height={1200} fetchPriority="high" style={{ objectPosition: SITE_PHOTOS.hero.pos }} /></figure>
        </div>
      </section>

      <section id="services" className="hm-sec" aria-labelledby="hm-svc-h"><div className="hm-wrap">
        <header className="hm-head"><h2 id="hm-svc-h">{F.title}</h2><p>{A.specLead}</p></header>
        <div className="hm-rows">{(["home", "video"] as const).map((k) => (
          <article key={k} className={`hm-row is-${k}`}>
            <figure><img src={photoUrl(k, 1280)} srcSet={photoSrcSet(k)} sizes="(max-width: 860px) 100vw, 55vw" alt="" width={1280} height={960} loading="lazy" style={{ objectPosition: SITE_PHOTOS[k].pos }} /></figure>
            <div className="hm-row-body">
              <span className="hm-row-tag">{k === "home" ? <House aria-hidden /> : <Video aria-hidden />}{t.tabs[k]}</span>
              <h3>{F[k].h}</h3><p>{F[k].p}</p>
              <ul className="ui-checks">{F[k].pts.map((x) => <li key={x}><Check aria-hidden />{x}</li>)}</ul>
              <a className="ui-btn ui-btn-ink" href={svcHref(k)}>{F[k].cta}</a>
            </div>
          </article>))}</div>
        <p className="hm-clinic"><Hospital aria-hidden /><a href={svcHref("clinic")}>{F.clinic}</a></p>
      </div></section>

      <section className="hm-mission" aria-labelledby="hm-mi-h"><div className="hm-wrap hm-mission-grid">
        <figure className="hm-mission-fig" aria-hidden><img src={photoUrl("cat", 1200)} srcSet={photoSrcSet("cat")} sizes="(max-width: 860px) 100vw, 40vw" alt="" width={1200} height={1500} loading="lazy" style={{ objectPosition: SITE_PHOTOS.cat.pos }} /></figure>
        <div className="hm-mission-txt"><h2 id="hm-mi-h">{A.missionH}</h2>{A.mission.map((x) => <p key={x}>{x}</p>)}<ul className="hm-mission-pts">{A.missionPts.map((x) => <li key={x}><Check aria-hidden />{x}</li>)}</ul></div>
      </div></section>

      <section id="how" className="hm-sec hm-how" aria-labelledby="hm-how-h"><div className="hm-wrap">
        <header className="hm-head"><h2 id="hm-how-h">{t.how}</h2></header>
        <ol className="hm-steps">{t.steps.map((s, i) => <li key={s.t}><span className="hm-step-n" aria-hidden>{i + 1}</span><h3>{s.t}</h3><p>{s.d}</p></li>)}</ol>
      </div></section>

      <section className="hm-sec hm-spec" aria-labelledby="hm-spec-h"><div className="hm-wrap">
        <header className="hm-head"><h2 id="hm-spec-h">{A.specH}</h2></header>
        <ul className="hm-spec-grid">{SPEC.map((x, i) => { const Ic = [Siren, Salad, Brain, Leaf, Rabbit, Activity][i] ?? Stethoscope; return (
          <li key={x.t}><span className="hm-spec-ico" aria-hidden><Ic /></span><h3>{x.t}</h3><p>{x.d}</p></li>); })}</ul>
        <p className="hm-more"><a href={`${base}/recherche?type=video`}>{t.book}</a></p>
      </div></section>

      {vets.length > 0 && <section className="hm-sec" aria-labelledby="vets-h"><div className="hm-wrap">
        <header className="hm-head"><h2 id="vets-h">{t.vets}</h2></header>
        <ul className="hm-vets">{vets.map((v) => (
          <li key={v.id}><span className="hm-vet-ico" aria-hidden><Stethoscope /></span>
            <div><h3><a href={`${base}/veterinaire/${v.slug}`}>{v.name}</a></h3><p className="hm-vet-meta">{t.kind[v.kind] ?? t.kind.vet}{v.address && <span>{v.address}</span>}</p>{v.headline && <p>{v.headline}</p>}</div>
            <a className="ui-btn ui-btn-line" href={`${base}/reserver/${v.slug}`}>{t.book}</a></li>))}</ul>
        <p className="hm-more"><a href={`${base}/recherche`}>{t.all}</a></p>
      </div></section>}

      <section className="hm-about" aria-labelledby="about-h"><div className="hm-wrap hm-about-grid">
        <div className="hm-about-side">
          <h2 id="about-h">{A.aboutH}</h2>
          <ul className="ui-checks">{L.pts.map((x) => <li key={x}><Check aria-hidden />{x}</li>)}</ul>
          <p className="hm-count"><Globe aria-hidden /><span>{L.avail} <strong>{Object.keys(COUNTRIES).length}</strong> {L.countries}</span></p>
        </div>
        <div className="hm-about-txt">{A.about.map((x) => <p key={x}>{x}</p>)}</div>
      </div></section>

      <section className="hm-sec hm-faq" aria-labelledby="faq-h"><div className="hm-wrap hm-faq-grid">
        <header className="hm-head"><h2 id="faq-h">{A.faqH}</h2><p>{A.contactH}</p><p><a href="mailto:contact@televet.co">{A.contactBtn}</a></p></header>
        <div className="ui-acc">{faqItems.map((x) => <details key={x.q}><summary>{x.q}</summary><p>{x.a}</p></details>)}</div>
      </div></section>

      <section className="hm-sec hm-index" aria-labelledby="dir-h"><div className="hm-wrap">
        <header className="hm-head"><h2 id="dir-h">{D.h1}</h2><p>{D.lead}</p></header>
        {cities.length > 0 && <ul className="hm-cities">{cities.map((c) => <li key={c.slug}><a href={`${base}/annuaire/${c.slug}`}><MapPin aria-hidden />{c.name}</a></li>)}</ul>}
        <p className="hm-more"><a href={`${base}/annuaire`}>{D.all ?? D.h1}</a></p>
        <div className="hm-index-cols">
          {cc === "FR" && lang === "fr" && <details className="hm-index-block wide hm-index-more"><summary><h3>{LK.byDep}</h3></summary><ul className="hm-index-list cols">{DEP_CODES.map((c) => <li key={c}><a href={`${base}/annuaire/departement/${depSlug(c)}`}>Vétérinaire {FR_DEPARTMENTS[c]} ({c})</a></li>)}</ul></details>}
          {cc !== "FR" && regionsOf(cc).length > 0 && <details className="hm-index-block wide hm-index-more"><summary><h3>{areaCopy(lang).byArea}</h3></summary><ul className="hm-index-list cols">{regionsOf(cc).map((r) => <li key={r.code}><a href={`${base}/annuaire/departement/${r.slug}`}>{LK.vetIn.replace("{c}", regionName(r, lang))}</a></li>)}</ul></details>}
          <div className="hm-index-block"><h3>{LK.animals}</h3><ul className="hm-index-list cols-2">{[...SPECIES_PAGES].map((c) => <li key={c}><a href={`${base}/${speciesSlug(c, lang)}`}>{pageName(c, lang)}</a></li>)}</ul></div>
          {latest.length > 0 && <div className="hm-index-block"><h3>{LK.latest}</h3><ul className="hm-index-list">{latest.map((p) => <li key={p.slug}><a href={`${base}/blog/${encodeURIComponent(p.slug)}`}>{p.title}</a></li>)}</ul><p className="hm-more"><a href={`${base}/blog`}>{LK.allGuides}</a></p></div>}
        </div>
      </div></section>

      <section className="hm-final" aria-labelledby="fin-h"><img className="hm-final-bg" src={photoUrl("final", 1600)} srcSet={photoSrcSet("final")} sizes="100vw" alt="" width={1600} height={1067} loading="lazy" aria-hidden style={{ objectPosition: SITE_PHOTOS.final.pos }} /><div className="hm-wrap hm-final-in">
        <div><h2 id="fin-h">{TVc.finalH}</h2><p>{TVc.finalP}</p></div>
        <a className="ui-btn ui-btn-white" href={`${base}/recherche`}>{L.book}</a>
        <p className="hm-final-links"><span>{t.pro}</span><a href={`${base}/pro`}>{t.proBtn}</a><a href="mailto:contact@televet.co">{A.contactBtn}</a></p>
      </div></section>
    </main>
  );
}
