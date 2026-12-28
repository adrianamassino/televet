import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { listPosts, renderPost } from "@/lib/blog";
import { COUNTRIES } from "@/lib/countries";
import { priceFloors } from "@/lib/real-prices";
import { BLOG_HOME } from "@/lib/seo";
import { DRAFT_COPY, LANG_NAME, readDraft } from "@/lib/drafts";
import { pick } from "@/lib/pick";
import DraftReview from "@/components/DraftReview";

/**
 * One blog draft, shown as the article will look, with a notice on top: not published, not reviewed by a vet yet.
 * Never indexed (noindex, nothing that presents it as an article of the blog, no visit counted), never linked from
 * the site. Rendered when asked: a draft is read by the few people who review it.
 */
export const dynamic = "force-dynamic";
type P = { params: Promise<{ lang: string; country: string; slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, country, slug } = await params;
  const d = await readDraft(lang, slug), C = pick(DRAFT_COPY, lang, country);
  return { title: d ? `${C.title} — ${d.title}` : C.title, robots: { index: false, follow: false } };
}

export default async function DraftPage({ params }: P) {
  const { lang, country, slug } = await params;
  if (!COUNTRIES[country.toUpperCase()]?.languages.includes(lang)) notFound();
  const d = await readDraft(lang, slug);
  // approved and published since: the address a vet was given leads to the article
  if (!d && /^[a-z0-9-]{1,160}$/.test(slug) && listPosts(lang).some((p) => p.slug === slug)) redirect(`/${lang}/${country}/blog/${slug}`);
  if (!d) notFound();
  const C = pick(DRAFT_COPY, lang, country), base = `/${lang}/${country}/blog/brouillons`;
  // prices in the text are those vets really offer in this country, as on a published article
  const html = renderPost(d.content, lang, { floors: await priceFloors(country), locale: `${lang}-${country.toUpperCase()}` });
  const words = d.content.split(/\s+/).filter(Boolean).length;
  const others = Object.entries(d.versions ?? {}).filter(([l]) => l !== lang && BLOG_HOME[l]);
  return (
    <main className="wrap narrow prose">
      {d.cover.startsWith("https://images.unsplash.com") && <link rel="preconnect" href="https://images.unsplash.com" />}
      <article>
        <header className="post-head">
          <nav aria-label="breadcrumb"><a href={`/${lang}/${country}`}>Televet</a> › <a href={`/${lang}/${country}/blog`}>Blog</a> › <a href={base} rel="nofollow">{C.title}</a></nav>
          <p role="note" style={{ background: "var(--mist)", border: "1px solid var(--line)", borderRadius: 12, padding: "12px 16px", color: "var(--ink)", fontWeight: 600 }}>{C.notice}</p>
          {d.category && <p className="post-chip">{d.category}</p>}
          <h1>{d.title}</h1>
          <p className="post-meta"><span>{d.author}</span><span>{words.toLocaleString(lang)} {C.words}</span><span>{Math.max(1, Math.round(words / 230))} {C.minutes}</span></p>
          {d.description && <p><em>{d.description}</em></p>}
        </header>
        <div dangerouslySetInnerHTML={{ __html: html }} />
      </article>
      {/* what vets decided so far, and the two decisions for a vet signed in with their Televet account */}
      <DraftReview lang={lang} country={country} slug={d.slug} hash={d.hash ?? ""} held={!!d.held} />
      <aside className="see-also">
        {others.length > 0 && <><h2>{C.versions}</h2>
          <ul className="link-grid one">{others.map(([l, s]) => <li key={l}><a href={`/${l}/${BLOG_HOME[l].toLowerCase()}/blog/brouillons/${s}`} hrefLang={l} rel="nofollow">{LANG_NAME[l] ?? l}</a></li>)}</ul></>}
        <p><a href={base} rel="nofollow">{C.all} →</a></p>
      </aside>
    </main>
  );
}
