import { BookOpen, Heart, Layers, MapPin, PawPrint, type LucideIcon } from "lucide-react";
import FooterGroup from "./FooterGroup";
import { blogLanguages, listPosts } from "@/lib/blog";
import { linkCopy, serviceHref, speciesLinks, topCities } from "@/lib/site-links";

/** Link columns shown at the bottom of every page (services, animals, towns, guides, Televet). */
export default async function FooterLinks({ lang, country }: { lang: string; country: string }) {
  const t = linkCopy(lang, country), base = `/${lang}/${country}`, cc = country.toUpperCase();
  const cities = await topCities(cc, 10);
  const posts = blogLanguages().includes(lang) ? listPosts(lang).slice(0, 6) : [];
  const col = (Icon: LucideIcon, title: string, links: { href: string; label: string; short?: string }[]) => links.length > 0 && (
    <FooterGroup title={title} icon={<Icon aria-hidden />}>{links.map((l) => <li key={l.href}><a href={l.href} title={l.label}>{l.short ? <><span className="foot-long">{l.label}</span><span className="foot-short">{l.short}</span></> : l.label}</a></li>)}</FooterGroup>);
  return (
    <nav className="foot-groups" aria-label={t.televet}>
      {col(PawPrint, t.services, [{ href: serviceHref(base, lang, "video"), label: lang === "fr" ? "Téléconsultation vétérinaire" : t.video }, { href: serviceHref(base, lang, "home"), label: t.home }, { href: serviceHref(base, lang, "clinic"), label: lang === "fr" ? "Consultation en clinique" : t.clinic },
        { href: `${base}/recherche`, label: t.search }, { href: `${base}/pricing`, label: t.pricing }, { href: `${base}/annuaire`, label: t.dir }])}
      {col(Layers, t.animals, speciesLinks(base, lang))}
      {col(MapPin, t.towns, [...cities.map((c) => ({ href: `${base}/annuaire/${c.slug}`, label: t.vetIn.replace("{c}", c.name), short: c.name })), ...(cities.length ? [{ href: `${base}/annuaire`, label: cc === "FR" && lang === "fr" ? t.byDep : t.allTowns }] : [])])}
      {col(BookOpen, t.guides, [...posts.map((p) => ({ href: `${base}/blog/${encodeURIComponent(p.slug)}`, label: p.title })), ...(posts.length ? [{ href: `${base}/blog`, label: t.allGuides }] : [])])}
      {col(Heart, t.televet, [{ href: `${base}/#about-h`, label: t.about }, { href: `${base}/faq`, label: t.faq }, { href: `${base}/pro`, label: t.pro }, { href: `${base}/contact`, label: t.contact }, { href: `${base}/compte`, label: t.account }])}
    </nav>
  );
}
