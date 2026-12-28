import { FooterCompanions, FooterTrail } from "@/components/FooterArt";
import { HeaderMenu } from "./HeaderMenu";
import { welcome } from "@/lib/welcome-copy";
import { Globe, ChevronDown, Mail } from "lucide-react";
import { BLOG_HOME } from "@/lib/seo";
import { COUNTRIES } from "@/lib/countries";
import { ShapeDefs } from "@/components/ShapeDefs";
import type { ReactNode } from "react";
import { brazilian } from "@/lib/brazilian";
import { voseo } from "@/lib/voseo";
import { pick } from "@/lib/pick";
import { LEGAL_LABEL, MENU } from "@/lib/site-copy";
import { HOME_LIGHT } from "./home-light-copy";
import { HOME } from "./home-copy";
import { FooterSocial } from "@/components/FooterSocial";
import FooterLinks from "@/components/FooterLinks";
import { StickyCta } from "@/components/ConversionCtas";

const NAV: Record<string, { vets: string; faq: string; blog: string; contact: string; rights: string; dir: string }> = {
  fr: { dir: "Annuaire", vets: "Espace vétérinaires", faq: "Questions fréquentes", blog: "Blog", contact: "Nous écrire", rights: "Des vétérinaires, à portée de visio." },
  it: { dir: "Elenco", vets: "Area veterinari", faq: "Domande frequenti", blog: "Blog", contact: "Scrivici", rights: "Veterinari a portata di video." },
  en: { dir: "Directory", vets: "For vets", faq: "FAQ", blog: "Blog", contact: "Contact us", rights: "Vets, one video call away." },
  es: { dir: "Directorio", vets: "Espacio veterinarios", faq: "Preguntas frecuentes", blog: "Blog", contact: "Escríbenos", rights: "Veterinarios a una videollamada." },
  pt: { dir: "Diretório", vets: "Área veterinários", faq: "Perguntas frequentes", blog: "Blog", contact: "Escreva-nos", rights: "Veterinários a uma videochamada." },
  de: { dir: "Verzeichnis", vets: "Für Tierärzte", faq: "Häufige Fragen", blog: "Blog", contact: "Kontakt", rights: "Tierärzte, ein Videoanruf entfernt." },
  pl: { dir: "Katalog", vets: "Strefa weterynarza", faq: "Pytania i odpowiedzi", blog: "Blog", contact: "Napisz do nas", rights: "Weterynarz na wyciągnięcie wideorozmowy." },
  nl: { dir: "Gids", vets: "Voor dierenartsen", faq: "Veelgestelde vragen", blog: "Blog", contact: "Contact", rights: "Dierenartsen, een videogesprek verderop." },
};

NAV["pt-BR"] = brazilian(NAV.pt);

NAV["es-AR"] = voseo(NAV.es); // Argentina reads the Spanish texts in rioplatense Spanish

/** Pages without a description of their own (account, booking steps) get the home page's one in their language, not a French default. */
export async function generateMetadata({ params }: { params: Promise<{ lang: string; country: string }> }) {
  const { lang, country } = await params;
  return { description: pick(HOME, lang, country).desc };
}

export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ lang: string; country: string }> }) {
  const { lang, country } = await params;
  const t = pick(NAV, lang, country), m = pick(MENU, lang, country), lg = pick(LEGAL_LABEL, lang, country), base = `/${lang}/${country}`;
  const w = pick(welcome, lang, country);
  const [find, how, login, register] = w.menu;
  return (
    <>
      <ShapeDefs />
      <HeaderMenu lang={lang}><div className="in">
        <a className="brand" href={base} aria-label="Televet"><img src="/logo.svg" alt="Televet" height={34} style={{ height: 34, width: "auto" }} /></a>
        <nav className="care-menu" aria-label={find}>
          <details name="televet-nav"><summary>{pick(HOME_LIGHT, lang, country).svcEyebrow}<ChevronDown /></summary><div>
            <a href={`${base}#services`}>{m.services}</a>
            <a href={`${base}#how`}>{how}</a>
            <a href={`${base}/recherche`}>{m.book}</a>
            <a href={`${base}/annuaire`}>{t.dir}</a>
            <a href={`${base}/pricing`}>{m.pricing}</a>
            <a href={`${base}/blog`}>{t.blog}</a>
            <a href={`${base}/pro`}>{t.vets}</a>
            <a href={`${base}#about-h`}>{m.about}</a>
            <a href={`${base}/contact`}>{m.contact}</a>
            <a href={`${base}/bienvenue`}>{register}</a>
          </div></details>
          <a href={`${base}#specialties`}>{w.specialties}</a>
          <a href={`${base}#animals`}>{w.animals}</a>
          <a href={`${base}/recherche`}>{w.vets}</a>
          <a href={`${base}/faq`}>FAQ</a>
        </nav>
        <details name="televet-nav" className="care-lang">
          <summary><Globe />{lang.toUpperCase()}<ChevronDown /></summary>
          <div>{Object.entries(BLOG_HOME).map(([l, home]) => {
            const region = COUNTRIES[country.toUpperCase()]?.languages.includes(l) ? country : home.toLowerCase();
            return <a key={l} href={`/${l}/${region}`} lang={l} hrefLang={l}>{new Intl.DisplayNames([l], {type:"language"}).of(l)}</a>;
          })}</div>
        </details>
        <div className="care-login"><a href={`${base}/compte`}>{login}</a></div>
        <details name="televet-nav" className="site-burger"><summary aria-label="Menu"><i /><i /><i /></summary>
          <nav aria-label="Menu">
            <a className="cta" href={`${base}/recherche`}>{m.book}</a>
            <a href={`${base}/annuaire`}>{t.dir}</a>
            <a href={`${base}/compte`}>{login}</a>
            <a href={`${base}/bienvenue`}>{register}</a>
            <a href={`${base}#specialties`}>{w.specialties}</a>
            <a href={`${base}#animals`}>{w.animals}</a>
            <a href={`${base}/faq`}>FAQ</a>
            <a href={`${base}#services`}>{m.services}</a>
            <a href={`${base}#how`}>{how}</a>
            <a href={`${base}/blog`}>{t.blog}</a>
            <a href={`${base}/pricing`}>{m.pricing}</a>
            <a href={`${base}#about-h`}>{m.about}</a>
            <a href={`${base}/contact`}>{m.contact}</a>
            <a href={`${base}/pro`}>{t.vets}</a>
          </nav>
        </details></div></HeaderMenu>
      {children}
      <StickyCta lang={lang} country={country} />
      <footer lang={lang} className="site-footer tv-footer">
        <div className="foot-top">
          <div className="foot-brand">
            <a href={base}><img src="/logo-white.svg" alt="Televet" width={188} height={44} /></a>
            <p>{t.rights}</p>
            <FooterCompanions />
          </div>
          <FooterLinks lang={lang} country={country} />
          <FooterTrail />
        </div>
        <div className="foot-end">
          <nav aria-label={t.rights}>
            <a href={`${base}/annuaire`}>{t.dir}</a>
            <a href={`${base}/blog`}>{t.blog}</a>
            <a href={`${base}/faq`} aria-label={t.faq}><span className="foot-long">{t.faq}</span><span className="foot-short">FAQ</span></a>
            <a href={`${base}/legal/privacy`}>{lg.privacy}</a>
            <a href={`${base}/legal/terms`}>{lg.terms}</a>
            <a href={`${base}/legal/medical`}>{lg.medical}</a>
          </nav>
          <div className="foot-contact"><a href="mailto:contact@televet.co"><Mail aria-hidden />{t.contact}</a><a href={base}>televet.co</a></div>
          <FooterSocial />
        </div>
      </footer>
    </>
  );
}
