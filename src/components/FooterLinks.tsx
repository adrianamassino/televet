import { blogLanguages, listPosts } from "@/lib/blog";
import { linkCopy, serviceHref, speciesLinks, topCities } from "@/lib/site-links";

/** Link columns shown at the bottom of every page (services, animals, towns, guides, Televet). */
export default async function FooterLinks({ lang, country }: { lang: string; country: string }) {
  const t = linkCopy(lang, country), base = `/${lang}/${country}`, cc = country.toUpperCase();
  const cities = await topCities(cc, 10);
  const posts = blogLanguages().includes(lang) ? listPosts(lang).slice(0, 6) : [];
  const col = (title: string, links: { href: string; label: string }[]) => links.length > 0 && (
    <div><h2>{title}</h2><ul>{links.map((l) => <li key={l.href}><a href={l.href}>{l.label}</a></li>)}</ul></div>);
  return (
    <nav className="foot-cols" aria-label={t.televet}>
      {col(t.services, [{ href: serviceHref(base, lang, "video"), label: t.video }, { href: serviceHref(base, lang, "home"), label: t.home }, { href: serviceHref(base, lang, "clinic"), label: t.clinic },
        { href: `${base}/recherche`, label: t.search }, { href: `${base}/pricing`, label: t.pricing }, { href: `${base}/annuaire`, label: t.dir }])}
      {col(t.animals, speciesLinks(base, lang))}
      {col(t.towns, [...cities.map((c) => ({ href: `${base}/annuaire/${c.slug}`, label: t.vetIn.replace("{c}", c.name) })), ...(cities.length ? [{ href: `${base}/annuaire`, label: cc === "FR" && lang === "fr" ? t.byDep : t.allTowns }] : [])])}
      {col(t.guides, [...posts.map((p) => ({ href: `${base}/blog/${encodeURIComponent(p.slug)}`, label: p.title.length > 62 ? p.title.slice(0, 60).replace(/\s+\S*$/, "") + "…" : p.title })), ...(posts.length ? [{ href: `${base}/blog`, label: t.allGuides }] : [])])}
      {col(t.televet, [{ href: `${base}/#about-h`, label: t.about }, { href: `${base}/faq`, label: t.faq }, { href: `${base}/pro`, label: t.pro }, { href: `${base}/contact`, label: t.contact }, { href: `${base}/compte`, label: t.account }])}
    </nav>
  );
}
