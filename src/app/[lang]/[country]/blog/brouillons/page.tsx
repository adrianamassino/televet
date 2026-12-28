import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { COUNTRIES } from "@/lib/countries";
import { BLOG_HOME } from "@/lib/seo";
import { DRAFT_COPY, DRAFT_LANGS, LANG_NAME, draftCounts, draftList } from "@/lib/drafts";
import { reviewsOf, stillHolds } from "@/lib/draft-reviews";
import { REVIEW_COPY } from "@/lib/draft-review-copy";
import { pick } from "@/lib/pick";

/**
 * The blog drafts of a language: articles written, not published, waiting for a vet's review.
 * Out of the blog, of the sitemaps and of the search engines (noindex, and nothing on the site links here): the address
 * is given by hand to the people who review. Rendered when asked, from the files written at build time.
 */
export const dynamic = "force-dynamic";
type P = { params: Promise<{ lang: string; country: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, country } = await params;
  return { title: `${pick(DRAFT_COPY, lang, country).title} | Televet`, robots: { index: false, follow: false } };
}

export default async function Drafts({ params }: P) {
  const { lang, country } = await params;
  if (!DRAFT_LANGS.includes(lang) || !COUNTRIES[country.toUpperCase()]?.languages.includes(lang)) notFound();
  const C = pick(DRAFT_COPY, lang, country), R = pick(REVIEW_COPY, lang, country), [rows, counts, reviews] = await Promise.all([draftList(lang), draftCounts(), reviewsOf(lang)]);
  // an approval counts for the text that was read: a draft edited since is to be reviewed again, so it carries no mark
  const ok = (r: (typeof rows)[number]) => stillHolds(reviews.get(r[0]), r[5]);
  const approved = rows.filter(ok).length, toFix = rows.filter((r) => reviews.get(r[0])?.status === "changes").length;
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
      {rows.length === 0 ? <p>{C.none}</p> : <p><strong>{C.count(rows.length)}</strong>{approved > 0 && <> · ✓ {approved} {R.badgeApproved}</>}{toFix > 0 && <> · {toFix} {R.badgeChanges}</>}</p>}
      {[...groups.entries()].map(([category, list]) => (
        <section key={category}>
          <h2>{category || "—"} <small>({list.length})</small></h2>
          <ul className="link-grid one">
            {list.map(([slug, title, , words, versions, hash]) => (
              <li key={slug}><a href={`${base}/${slug}`} rel="nofollow">{title}</a><small style={{ display: "block" }}>{stillHolds(reviews.get(slug), hash) ? <strong>✓ {R.badgeApproved} · </strong> : reviews.get(slug)?.status === "changes" ? <strong>{R.badgeChanges} · </strong> : null}{words.toLocaleString(lang)} {C.words} · {versions > 1 ? C.langs(versions) : C.onlyThis}</small></li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
