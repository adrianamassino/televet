import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { COUNTRIES } from "@/lib/countries";
import { BLOG_HOME } from "@/lib/seo";
import { DRAFT_COPY, DRAFT_LANGS, LANG_NAME, draftCounts, draftList } from "@/lib/drafts";

/**
 * The blog drafts of a language: articles written, not published, waiting for a vet's review.
 * Out of the blog, of the sitemaps and of the search engines (noindex, and nothing on the site links here): the address
 * is given by hand to the people who review. Rendered when asked, from the files written at build time.
 */
export const dynamic = "force-dynamic";
type P = { params: Promise<{ lang: string; country: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang } = await params;
  return { title: `${(DRAFT_COPY[lang] ?? DRAFT_COPY.en).title} | Televet`, robots: { index: false, follow: false } };
}

export default async function Drafts({ params }: P) {
  const { lang, country } = await params;
  if (!DRAFT_LANGS.includes(lang) || !COUNTRIES[country.toUpperCase()]?.languages.includes(lang)) notFound();
  const C = DRAFT_COPY[lang], [rows, counts] = await Promise.all([draftList(lang), draftCounts()]);
  const groups = new Map<string, typeof rows>();
  for (const r of rows) { const g = groups.get(r[2]) ?? []; g.push(r); groups.set(r[2], g); }
  const base = `/${lang}/${country}/blog/brouillons`;
  return (
    <main className="wrap narrow">
      <nav aria-label="breadcrumb"><a href={`/${lang}/${country}`}>Televet</a> › <a href={`/${lang}/${country}/blog`}>Blog</a></nav>
      <h1>{C.title}</h1>
      <p role="note" style={{ background: "var(--mist)", border: "1px solid var(--line)", borderRadius: 12, padding: "12px 16px", color: "var(--ink)" }}>{C.lead}</p>
      <p className="link-row" style={{ display: "flex", flexWrap: "wrap", gap: "8px 14px" }}>
        {DRAFT_LANGS.filter((l) => counts[l]).map((l) => l === lang
          ? <strong key={l}>{LANG_NAME[l]} ({counts[l]})</strong>
          : <a key={l} href={`/${l}/${BLOG_HOME[l].toLowerCase()}/blog/brouillons`} hrefLang={l} rel="nofollow">{LANG_NAME[l]} ({counts[l]})</a>)}
      </p>
      {rows.length === 0 ? <p>{C.none}</p> : <p><strong>{C.count(rows.length)}</strong></p>}
      {[...groups.entries()].map(([category, list]) => (
        <section key={category}>
          <h2>{category || "—"} <small>({list.length})</small></h2>
          <ul className="link-grid one">
            {list.map(([slug, title, , words, versions]) => (
              <li key={slug}><a href={`${base}/${slug}`} rel="nofollow">{title}</a><small style={{ display: "block" }}>{words.toLocaleString(lang)} {C.words} · {versions > 1 ? C.langs(versions) : C.onlyThis}</small></li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
