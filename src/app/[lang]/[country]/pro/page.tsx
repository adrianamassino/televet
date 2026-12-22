import { PRO_X } from "@/lib/pro-extra";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BellRing, Bird, Cat, CalendarCheck, Check, CreditCard, Dog, Laptop, Lightbulb, Lock, Rabbit, Settings2, Smartphone, Video } from "lucide-react";
import { COUNTRIES } from "@/lib/countries";
import { PRO } from "@/lib/pro-copy";
import { breadcrumbLd, faqLd, ldJson, organizationLd, pageMetadata, SITE } from "@/lib/seo";

type P = { params: Promise<{ lang: string; country: string }> };
const ok = (lang: string, cc: string) => !!COUNTRIES[cc] && COUNTRIES[cc].languages.includes(lang);
const copy = (lang: string, country = "") => PRO[`${lang}-${country.toUpperCase()}`] ?? PRO[lang] ?? PRO.en;   // languages without a translation show English and are not indexed

/** Where "Create my profile" leads: the built-in sign-up page, unless PRO_SIGNUP_URL overrides it. */
const signupUrl = (lang: string, cc: string) => process.env.PRO_SIGNUP_URL?.replace("{lang}", lang).replace("{country}", cc.toLowerCase()) || `/${lang}/${cc.toLowerCase()}/pro/inscription`;

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, country } = await params;
  const cc = country.toUpperCase();
  if (!ok(lang, cc)) return {};
  const t = copy(lang, country);
  return pageMetadata({ title: t.title, description: t.description, lang, country: cc, path: (l, c) => `/${l}/${c.toLowerCase()}/pro`, index: !!PRO[lang] });
}

export default async function ProPage({ params }: P) {
  const { lang, country } = await params;
  const cc = country.toUpperCase();
  if (!ok(lang, cc)) notFound();
  const t = copy(lang, country);
  const base = `${SITE}/${lang}/${country}`;
  const ld = [organizationLd(), faqLd([...t.faq, ...(PRO_X[`${lang}-${cc}`] ?? PRO_X[lang])?.moreFaq ?? []].map(([q, a]) => ({ q, a }))), breadcrumbLd([{ name: "Televet", url: `${base}/` }, { name: "Televet Pro", url: `${base}/pro` }])];
  const X = PRO_X[`${lang}-${cc}`] ?? PRO_X[lang];
  const cta = signupUrl(lang, cc);
  const icons = [CalendarCheck, Settings2, CreditCard, Video, BellRing], moreIcons = [Lightbulb, Laptop, Lock, Smartphone];
  return (
    <main className="pr">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(ld) }} />
      {/* v71 — vets' page in the same system as the home: calm hero with a sample booking, benefits as a quiet grid, the French rules as plain reading, FAQ, one closing band */}
      <section className="pr-hero"><div className="hm-wrap pr-hero-grid">
        <div>
          <h1>{t.h1}</h1>
          <p className="hm-lead">{t.sub}</p>
          <p className="pr-cta"><a className="ui-btn ui-btn-primary" href={cta}>{t.cta}</a><span>{t.ctaNote}</span></p>
          <div className="pr-pets"><span aria-hidden><Dog /><Cat /><Rabbit /><Bird /></span><p>{t.pets}</p></div>
        </div>
        <figure className="pr-ticket" aria-label={t.ticket.sample}>
          <div className="pr-ticket-top"><p className="pr-ticket-kind"><span>Televet</span><span><Video aria-hidden />{t.ticket.kind}</span></p><p className="pr-ticket-pet">Luna</p><p className="pr-ticket-breed">Labrador</p></div>
          <div className="pr-ticket-bot"><p className="pr-ticket-when">{t.ticket.when}</p>
            <p className="pr-ticket-status"><span className="wait">{t.ticket.s0}</span><span className="ok"><Check aria-hidden />{t.ticket.s1}</span></p>
            <p className="pr-ticket-paid"><CreditCard aria-hidden />{t.ticket.paid}</p></div>
          <figcaption>{t.ticket.sample}</figcaption>
        </figure>
      </div></section>

      <section className="hm-sec" aria-labelledby="b"><div className="hm-wrap">
        <header className="hm-head"><h2 id="b">{t.benefitsTitle}</h2></header>
        <ul className="pr-facts">{t.benefits.map(([h, d], i) => { const I = icons[i] ?? icons[0]; return <li key={h}><span className="hm-spec-ico" aria-hidden><I /></span><h3>{h}</h3><p>{d}</p></li>; })}
          {X && X.moreBenefits.map(([h, d], i) => { const I = moreIcons[i] ?? Check; return <li key={h}><span className="hm-spec-ico" aria-hidden><I /></span><h3>{h}</h3><p>{d}</p></li>; })}</ul>
        {X && <p className="pr-free"><Check aria-hidden />{X.free}</p>}
      </div></section>

      {X && <section className="hm-sec hm-how" aria-labelledby="df"><div className="hm-wrap">
        <header className="hm-head"><h2 id="df">{X.diffH}</h2></header>
        <div className="pr-diff"><div><h3>{X.diffTa[0]}</h3><p>{X.diffTa[1]}</p></div><div><h3>{X.diffTc[0]}</h3><p>{X.diffTc[1]}</p></div></div>
      </div></section>}

      {X && <section className="hm-sec pr-reg" aria-labelledby="rg"><div className="hm-wrap">
        <header className="hm-head"><h2 id="rg">{X.regH}</h2><p>{X.regIntro}</p></header>
        <div className="pr-reg-cols"><ul className="ui-checks">{X.regPts.map((x) => <li key={x}><Check aria-hidden />{x}</li>)}</ul><ul className="ui-checks">{X.regCond.map((x) => <li key={x}><Check aria-hidden />{x}</li>)}</ul></div>
        <p className="pr-fine">{X.regNote}</p>
        <div className="pr-rx"><h3>{X.rxH}</h3><p>{X.rxP}</p><ul className="ui-checks">{X.rxPts.map((x) => <li key={x}><Check aria-hidden />{x}</li>)}</ul></div>
      </div></section>}

      <section className="hm-sec hm-how" aria-labelledby="s"><div className="hm-wrap">
        <header className="hm-head"><h2 id="s">{t.stepsTitle}</h2></header>
        <ol className="hm-steps pr-steps">{t.steps.map((x, i) => <li key={x}><span className="hm-step-n" aria-hidden>{i + 1}</span><p>{x}</p></li>)}</ol>
      </div></section>

      <section className="hm-sec hm-faq" aria-labelledby="f"><div className="hm-wrap hm-faq-grid">
        <header className="hm-head"><h2 id="f">{t.faqTitle}</h2></header>
        <div className="ui-acc">{[...t.faq, ...(X?.moreFaq ?? [])].map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </div></section>

      <section className="hm-final" aria-labelledby="pr-fin"><div className="hm-wrap hm-final-in">
        <div><h2 id="pr-fin">{t.h1}</h2><p>{t.ctaNote}</p></div>
        <a className="ui-btn ui-btn-white" href={cta}>{t.cta}</a>
        <p className="hm-final-links pr-legal">{t.legal}</p>
      </div></section>
    </main>
  );
}
