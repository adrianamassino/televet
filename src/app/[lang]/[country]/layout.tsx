import { ShapeDefs } from "@/components/ShapeDefs";
import type { ReactNode } from "react";
import { brazilian } from "@/lib/brazilian";
import { pick } from "@/lib/pick";
import { LEGAL_LABEL, MENU } from "@/lib/site-copy";
import { photoCredits } from "@/lib/site-photos";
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

export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ lang: string; country: string }> }) {
  const { lang, country } = await params;
  const t = pick(NAV, lang, country), m = pick(MENU, lang, country), lg = pick(LEGAL_LABEL, lang, country), base = `/${lang}/${country}`;
  return (
    <>
      <ShapeDefs />
      {/* v71 — header: logo, five links, one booking button; on phones and tablets the links move into the menu */}
      <header className="tvh"><div className="tvh-in">
        <a className="tvh-logo" href={`${base}/`} aria-label="Televet"><img src="/logo.svg" alt="Televet" width={129} height={30} /></a>
        <nav className="tvh-nav" aria-label="Main"><a href={`${base}/#services`}>{m.services}</a><a href={`${base}/pricing`}>{m.pricing}</a><a href={`${base}/#about-h`}>{m.about}</a><a href={`${base}/contact`}>{m.contact}</a><a href={`${base}/pro`}>{t.vets}</a></nav>
        <a className="tvh-cta" href={`${base}/recherche`}>{m.book}</a>
        <details className="tvh-burger"><summary aria-label="Menu"><i /><i /><i /></summary>
          <nav aria-label="Menu"><a href={`${base}/#services`}>{m.services}</a><a href={`${base}/pricing`}>{m.pricing}</a><a href={`${base}/#about-h`}>{m.about}</a><a href={`${base}/contact`}>{m.contact}</a><a href={`${base}/pro`}>{t.vets}</a><a className="tvh-menu-cta" href={`${base}/recherche`}>{m.book}</a></nav>
        </details>
      </div></header>
      {children}
      <StickyCta lang={lang} country={country} />
      <footer className="tvf">
        <div className="tvf-in tvf-top"><div className="tvf-brand"><img src="/logo-white.svg" alt="Televet" width={121} height={28} /><p>{t.rights}</p><p><a href="mailto:contact@televet.co">{t.contact}</a></p></div><FooterLinks lang={lang} country={country} /></div>
        <div className="tvf-in tvf-bottom"><nav aria-label="Footer"><a href={`${base}/annuaire`}>{t.dir}</a><a href={`${base}/blog`}>{t.blog}</a><a href={`${base}/faq`}>{t.faq}</a><a href={`${base}/compte`}>{({ fr: "Mon compte", it: "Account", es: "Mi cuenta" } as Record<string, string>)[lang] ?? "Account"}</a><a href={`${base}/legal/privacy`}>{lg.privacy}</a><a href={`${base}/legal/terms`}>{lg.terms}</a><a href={`${base}/legal/medical`}>{lg.medical}</a></nav><span>televet.co</span><span className="tvf-credits">Photos : {photoCredits().map((p, i) => <span key={p.user}>{i > 0 && ", "}<a href={`https://unsplash.com/@${p.user}`} rel="noopener">{p.credit}</a></span>)} (Unsplash)</span></div>
        <div className="tvf-mark" aria-hidden><img src="/logo-white.svg" alt="" width={1200} height={278} loading="lazy" /></div>
      </footer>
    </>
  );
}
