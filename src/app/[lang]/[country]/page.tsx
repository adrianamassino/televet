import Image from "next/image";
import { welcome } from "@/lib/welcome-copy";
import { Calendar, CircleCheck, FolderPlus } from "lucide-react";
import { areaCopy, regionName, regionsOf } from "@/lib/regions";
import { pick } from "@/lib/pick";
import { faqWithPrices } from "@/lib/faq";
import { kept } from "@/lib/kept";
import { SPECIALTIES_FR } from "./specialties-fr";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Globe, Activity, ArrowRight, Brain, Check, Clock, Leaf, MapPin, MessageCircle, Mic, PhoneOff, Salad, Siren, Bird, Cat, CalendarCheck, ClipboardList, Dog, FileText, Fish, Hospital, House, Rabbit, Rat, Search, ShieldCheck, Stethoscope, Turtle, Video, BellRing, HeartPulse, Syringe, Pill, Microscope, Bone, PawPrint, Sparkles, Heart, Cross, Thermometer } from "lucide-react";
import { adminClient } from "@/lib/supabase";
import { COUNTRIES } from "@/lib/countries";
import { breadcrumbLd, faqLd, ldJson, organizationLd, pageMetadata, SITE } from "@/lib/seo";
import { VI } from "@/components/VI";
import { DIR } from "./annuaire/copy";
import { slugify } from "@/lib/seo";
import { CONSULT, FOCUS, HOME } from "./home-copy";
import { ABOUT } from "./about-copy";
import { TV } from "./tv-copy";
import "./home-brand.css";
import "./home-light.css";
import { HOME_LIGHT } from "./home-light-copy";
import { DEP_CODES, FR_DEPARTMENTS, depSlug } from "@/lib/fr-departments";
import { cityCounts, linkCopy } from "@/lib/site-links";
import { blogLanguages, listPosts } from "@/lib/blog";
import { SPECIES_PAGES, SPECIES_LANGS, pageName } from "@/lib/species";
import { MENU } from "@/lib/site-copy";
import { speciesSlug } from "@/lib/species";
import { SERVICE_SLUGS } from "@/lib/seo";

/** Home: rendered on request, so a vet who joins or is taken offline shows at once. It costs two short reads
 *  (six vets; the towns list is kept in memory, see cityCounts). On Cloudflare a page built ahead could only change
 *  with the next publication: fine for articles, wrong for the list of vets. */
export const dynamic = "force-dynamic";
/** Classic filled paw of the references (four toes and a pad). */
const Paw = (p: { className?: string }) => <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...p}><ellipse cx="5" cy="10.2" rx="2.1" ry="2.7" transform="rotate(-18 5 10.2)" /><ellipse cx="9.4" cy="5.6" rx="2.2" ry="2.9" transform="rotate(-6 9.4 5.6)" /><ellipse cx="14.6" cy="5.6" rx="2.2" ry="2.9" transform="rotate(6 14.6 5.6)" /><ellipse cx="19" cy="10.2" rx="2.1" ry="2.7" transform="rotate(18 19 10.2)" /><path d="M12 11.2c-3 0-6 3.4-6 6.3 0 1.9 1.4 3 3.200 3 1.100 0 1.900-.5 2.800-.5s1.700.5 2.800.5c1.800 0 3.200-1.100 3.200-3 0-2.900-3-6.300-6-6.300z" /></svg>;
type P = { params: Promise<{ lang: string; country: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, country } = await params; const t = pick(HOME, lang, country);
  return pageMetadata({ title: t.title, description: t.desc, lang, country: country.toUpperCase(), path: (l, c) => `/${l}/${c.toLowerCase()}` });
}

export default async function OwnerHome({ params }: P) {
  const { lang, country } = await params; const cc = country.toUpperCase(), t = pick(HOME, lang, country);
  if (!COUNTRIES[cc] || !COUNTRIES[cc].languages.includes(lang)) notFound();
  const w = pick(welcome, lang, country);
  const base = `/${lang}/${country}`;
  let vets: { id: string; name: string; slug: string; kind: string; headline: string | null; address: string | null }[] = [];
  // read once a minute per country (the page is asked far more often than vets change), last known list if the database does not answer
  try {
    vets = await kept(`home:vets:${cc}`, 60_000, async () => {
      const { data, error } = await adminClient().from("practices").select("id, name, slug, kind, headline, address").eq("country", cc).eq("published", true).order("featured_rank", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(6);
      if (error) throw new Error(error.message);
      return data ?? [];
    }, { staleMs: 15 * 60_000 });
  } catch { /* no data yet */ }
  let cities: { slug: string; name: string; n: number }[] = [];
  try { cities = (await cityCounts(cc)).slice(0, 12); } catch { /* none */ }
  const D = pick(DIR, lang, country), F = pick(FOCUS, lang, country);
  const A = pick(ABOUT, lang, country), TVc = pick(TV, lang, country);
  const faqItems = lang === "fr" ? (await faqWithPrices("fr", cc)).items : A.faq;   // prices in the answers: those vets really offer in this country
  const L = { ...pick(HOME_LIGHT, lang, country), book: pick(MENU, lang, country).book };
  const LK = linkCopy(lang, country), latest = blogLanguages().includes(lang) ? listPosts(lang).slice(0, 12) : [];
  const C = pick(CONSULT, lang, country), CP = { home: "vet-family", video: "vet-white-cat", clinic: "vet-dachshund" } as const;
  const AI = ["dog", "cat", "rabbit", "bird", "turtle", "hamster"], MI = ["stethoscope", "syringe", "bottle", "pill", "thermometer", "bandage", "bone", "pawHeart"], TI = ["shield", "calendar", "chat", "clipboard"], SI = ["magnifier", "calendar", "vet"];
  return (
    <main className="tv tl">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson([organizationLd(), breadcrumbLd([{ name: "Televet", url: `${SITE}${base}/` }]), faqLd(A.faq), ...(["home", "video"] as const).map((k) => ({ "@context": "https://schema.org", "@type": "Service", name: (pick(FOCUS, lang, country))[k].h, description: (FOCUS[lang] ?? FOCUS.en)[k].p, serviceType: k === "home" ? "Veterinary home visit" : "Veterinary telemedicine", provider: { "@type": "Organization", name: "Televet", url: SITE }, areaServed: { "@type": "Country", name: COUNTRIES[cc].code }, url: `${SITE}${base}/${SERVICE_SLUGS[k][lang] ?? SERVICE_SLUGS[k].en}` }))]) }} />
      <section className="care" aria-labelledby="tv-h1">
        <div className="care-stage">
          <div className="care-copy">
            <h1 id="tv-h1">{w.title[0]} <span>{w.title[1]}</span></h1>
            <p className="care-wide">{w.intro}</p>
            <p className="care-compact">{w.mobile.intro}</p>
            <div className="care-actions">
              {(["video","home"] as const).map(mode => {
                const Icon = mode === "video" ? Video : House;
                return <a key={mode} href={`${base}/recherche?type=${mode}`}>
                  <Icon aria-hidden />
                  <span className="care-wide"><strong>{w[mode][0]}</strong><small>{w[mode][1]} →</small></span>
                  <span className="care-compact">
                    <strong>{mode === "video" ? w.mobile.videoTitle : w.home[0]}</strong>
                    <small>{mode === "video" ? w.mobile.videoText : w.mobile.homeText}</small>
                    <b>{mode === "video" ? w.mobile.videoAction : w.mobile.homeAction}<ArrowRight aria-hidden /></b>
                  </span>
                </a>;
              })}
            </div>
            <a className="care-clinic" href={`${base}/recherche?type=clinic`}>
              <Hospital className="care-compact" aria-hidden />
              <span className="care-compact">{w.mobile.clinic}</span>
              <span className="care-wide">{w.clinic}</span><ArrowRight aria-hidden />
            </a>
            <ul>{w.trust.map(label => <li key={label}><CircleCheck aria-hidden />{label}</li>)}</ul>
          </div>
          <picture>
            <source media="(max-width: 860px)" srcSet="/brand/companions.webp" width={590} height={302} />
            <img src="/brand/care.webp" alt="" width={1536} height={1024} fetchPriority="high" />
          </picture>
        </div>
        <div className="care-steps">
          {[Calendar, Video, House, FolderPlus].map((Icon,i) =>
            <a key={i} href={base + ["/recherche","/recherche?type=video","/recherche?type=home","/compte"][i]}>
              <Icon aria-hidden /><strong>{w.steps[i][0]}</strong>{w.steps[i][1]}
            </a>)}
        </div>
        <nav className="care-pets" aria-label={w.animals}>
          <h2>{w.animals}</h2>
          <div>{["dog","cat","rabbit","bird","reptile","equine"].map(code =>
            <a key={code} href={`${base}/recherche?sp=${code}`}>
              <img loading="lazy" src={`/illus/tech-soft-pastel/${code}.webp`} width={158} height={127} alt="" />{pageName(code === "equine" ? "horse" : code, lang)} →
            </a>)}</div>
        </nav>
      </section>

      <section id="how" className="tl-sec tl-how" aria-labelledby="how2-h"><div className="tv-wrap tl-how-grid">
        <figure className="tl-how-img" aria-hidden><Image src="/illus/tech-soft-pastel/vet.webp" alt="" width={500} height={445} sizes="(max-width:860px) 90vw, 44vw" /></figure>
        <div><p className="tl-eye">{L.howEyebrow}</p><h2 id="how2-h">{L.howH}</h2>
          <ol className="tl-steps">{L.steps.map((x, i) => <li key={x}><b>{i + 1}</b><span>{x}</span></li>)}</ol>
          <a className="tl-btn" href={`${base}/faq`}>{L.seeHow}<ArrowRight aria-hidden /></a></div>
      </div></section>

      <section className="tl-tm" aria-labelledby="tm-h">
        <div className="tl-tm-img tl-illus" aria-hidden><Image src="/brand/visit.webp" alt="" width={1080} height={720} sizes="(max-width:860px) 90vw, 44vw" /></div>
        <div className="tv-wrap"><div className="tl-tm-text">
          <h2 id="tm-h">{TVc.tm[0]}<span className="tl-acc">{TVc.tm[1]}</span>{TVc.tm[2]}</h2><p>{TVc.tmp}</p>
          <a className="tl-btn tl-btn-line" href="#services">{TVc.discover}<ArrowRight aria-hidden /></a>
        </div></div>
      </section>

      <section id="services" className="tl-sec tl-svc" aria-labelledby="svc2-h"><div className="tv-wrap tl-svc-grid">
        <div className="tl-intro"><p className="tl-eye">{L.svcEyebrow}</p><h2 id="svc2-h">{L.svcH}</h2><p>{L.svcP}</p><a className="tl-ul" href={`${base}/recherche`}>{L.explore}<ArrowRight aria-hidden /></a></div>
        <ul className="tl-cards">{L.cards.map((x, i) => { const img = ["vet-dachshund", "vet-cat", "vet-pomeranian", "vet-family"][i]; const to = [`${base}/${SERVICE_SLUGS.video[lang] ?? SERVICE_SLUGS.video.en}`, `${base}/recherche`, `${base}/recherche?type=video`, `${base}/${speciesSlug("exotic", lang)}`][i]; return <li key={x}><a href={to}><Image sizes="(max-width: 860px) 45vw, 23vw" src={`/photos/${img}.jpg`} alt="" loading="lazy" width={733} height={733} /><span>{x}<ArrowRight aria-hidden /></span></a></li>; })}</ul>
      </div></section>

      <section className="tl-sec tl-why" aria-labelledby="why-h"><div className="tv-wrap tl-why-grid">
        <div className="tl-intro"><p className="tl-eye">{L.whyEyebrow}</p><h2 id="why-h">{L.whyH}</h2>
          <ul className="tl-checks">{L.pts.map((x) => <li key={x}><Check aria-hidden />{x}</li>)}</ul>
          <a className="tl-ul" href="#about-h">{L.more}<ArrowRight aria-hidden /></a></div>
        <div className="tl-map"><div className="tl-map-img" aria-hidden><img src="/brand/world.svg" alt="" loading="lazy" width={900} height={440} />{[1, 2, 3, 4, 5, 6, 7].map((n) => <i key={n} className={`m${n}`} />)}</div>
          <p className="tl-count"><Globe aria-hidden /><span>{L.avail}</span><strong>{Object.keys(COUNTRIES).length}</strong><span>{L.countries}</span></p></div>
      </div></section>

      <div className="tv-wrap">
      <section className="tv-search" aria-label={t.go}>
        <form action={`${base}/recherche`} method="get">
          <div className="tv-tabs" role="radiogroup">{(["home", "video", "clinic"] as const).map((k, i) => { const Ic = { home: House, video: Video, clinic: Hospital }[k]; return <label key={k}><input type="radio" name="type" value={k} defaultChecked={i === 0} /><span><Ic aria-hidden />{t.tabs[k]}</span></label>; })}</div>
          <div className="tv-search-row"><input name="q" type="search" placeholder={t.ph} aria-label={t.ph} autoComplete="address-level2" /><button className="tv-btn tv-btn-primary" type="submit"><Search aria-hidden />{t.go}</button></div>
        </form>
      </section>

      <section id="consult" className="tv-sec" aria-labelledby="svc-h">
        <header className="tv-head"><h2 id="svc-h">{F.title}</h2><p>{A.specLead}</p></header>
        <div className="tv-focus">{(["home", "video"] as const).map((k) => (
          <article key={k} className={`tv-card tv-focus-card ${k}`}>
            <figure className="tv-round"><img src={`/photos/${k === "home" ? "vet-family" : "vet-white-cat"}.jpg`} alt="" width={1100} height={734} loading="lazy" /></figure>
            <div><h3>{F[k].h}</h3><p>{F[k].p}</p><ul>{F[k].pts.map((x) => <li key={x}><Check aria-hidden />{x}</li>)}</ul>
              <a className="tv-link" href={`${base}/${SERVICE_SLUGS[k][lang] ?? SERVICE_SLUGS[k].en}`}>{F[k].cta}<ArrowRight aria-hidden /></a></div>
          </article>))}</div>
        <ul className="tv-spec">{A.spec.map((x, i) => { const Ic = [Siren, Salad, Brain, Leaf, Rabbit, Activity][i] ?? Stethoscope; return <li key={x.t} className="tv-card"><span className="tv-ico"><Ic aria-hidden /></span><h3>{x.t}</h3><p>{x.d}</p></li>; })}</ul>
        <p className="tv-more"><a className="tv-link" href={`${base}/${SERVICE_SLUGS.clinic[lang] ?? SERVICE_SLUGS.clinic.en}`}>{F.clinic}<ArrowRight aria-hidden /></a></p>
      </section>

      <section className="tv-sec" aria-labelledby="vets-h">
        <header className="tv-head"><h2 id="vets-h">{t.vets}</h2></header>
        {vets.length ? <ul className="tv-vets">{vets.map((v) => (
          <li key={v.id} className="tv-card"><span className="tv-avatar" aria-hidden><Stethoscope /></span>
            <div><h3><a href={`${base}/veterinaire/${v.slug}`}>{v.name}</a></h3><small>{t.kind[v.kind] ?? t.kind.vet}{v.address ? ` · ${v.address}` : ""}</small>{v.headline && <p>{v.headline}</p>}</div>
            <a className="tv-btn tv-btn-outline" href={`${base}/reserver/${v.slug}`}>{t.book}</a></li>))}</ul> : <p className="tv-muted">{t.none}</p>}
        {vets.length > 0 && <p className="tv-more"><a className="tv-link" href={`${base}/recherche`}>{t.all}<ArrowRight aria-hidden /></a></p>}
      </section>

      {lang === "fr" && <section className="tv-sec" aria-labelledby="spec-h">
        <header className="tv-head"><h2 id="spec-h">Nos domaines d&apos;expertise</h2><p>Leur bien-être, notre passion : des vétérinaires partenaires pour chaque besoin, en téléconseil.</p></header>
        <ul className="tv-spec-grid">{SPECIALTIES_FR.map((x) => <li key={x.t}><span aria-hidden>{x.e}</span><h3>{x.t}</h3><p>{x.d}</p><a href={`${base}/recherche?type=video`}>Prendre RDV →</a></li>)}</ul>
      </section>}

      <section className="tv-sec tv-about" aria-labelledby="about-h">
        <header className="tv-head"><h2 id="about-h">{A.aboutH}</h2></header>
        <div className="tv-cols">{A.about.map((x) => <p key={x}>{x}</p>)}</div>
      </section>

      <section className="tv-sec tv-faq" aria-labelledby="faq-h">
        <header className="tv-head"><h2 id="faq-h">{A.faqH}</h2></header>
        {faqItems.map((x) => <details key={x.q}><summary>{x.q}</summary><p>{x.a}</p></details>)}
      </section>

      <section className="tv-sec tv-dir" aria-labelledby="dir-h">
        <header className="tv-head"><h2 id="dir-h">{D.h1}</h2><p>{D.lead}</p></header>
        {cities.length > 0 && <ul className="tv-chips link">{cities.map((c) => <li key={c.slug}><a href={`${base}/annuaire/${c.slug}`}><MapPin aria-hidden />{c.name}</a></li>)}</ul>}
        <p className="tv-more"><a className="tv-link" href={`${base}/annuaire`}>{D.all ?? D.h1}<ArrowRight aria-hidden /></a></p>
      </section>
      </div>

      <section className="tl-sec tl-links" aria-label={LK.dir}><div className="tv-wrap">
        {cc === "FR" && lang === "fr" && <><h2>{LK.byDep}</h2><ul className="link-grid">{DEP_CODES.map((c) => <li key={c}><a href={`${base}/annuaire/departement/${depSlug(c)}`}>Vétérinaire {FR_DEPARTMENTS[c]} ({c})</a></li>)}</ul></>}
        {cc !== "FR" && regionsOf(cc).length > 0 && <><h2>{areaCopy(lang, cc).byArea}</h2><ul className="link-grid">{regionsOf(cc).map((r) => <li key={r.code}><a href={`${base}/annuaire/departement/${r.slug}`}>{LK.vetIn.replace("{c}", regionName(r, lang))}</a></li>)}</ul></>}
        <h2>{LK.animals}</h2><ul className="link-grid">{[...SPECIES_PAGES].map((c) => <li key={c}><a href={`${base}/${speciesSlug(c, lang)}`}>{pageName(c, lang)}</a></li>)}</ul>
        {latest.length > 0 && <><h2>{LK.latest}</h2><ul className="link-grid two">{latest.map((p) => <li key={p.slug}><a href={`${base}/blog/${encodeURIComponent(p.slug)}`}>{p.title}</a></li>)}</ul><p><a className="tl-ul" href={`${base}/blog`}>{LK.allGuides}<ArrowRight aria-hidden /></a></p></>}
      </div></section>

      <section className="tl-final" aria-labelledby="fin-h">
        <svg className="tl-wave" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden><path d="M0 90V52C240 8 470 0 720 30s520 44 720-8v68z" /></svg>
        <Paw className="tl-paw" aria-hidden />
        <div className="tv-wrap tl-final-in"><div><h2 id="fin-h">{TVc.finalH}</h2><p>{TVc.finalP}</p></div>
          <a className="tl-btn tl-btn-white" href={`${base}/recherche`}>{L.book}<ArrowRight aria-hidden /></a></div>
        <p className="tl-pro"><a href={`${base}/pro`}>{t.pro} {t.proBtn}</a> · <a href="mailto:contact@televet.co">{A.contactBtn}</a></p>
      </section>
    </main>
  );
}
