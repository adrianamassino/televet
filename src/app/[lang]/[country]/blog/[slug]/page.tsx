import { linkCopy, relatedPosts, serviceHref, speciesOfPost } from "@/lib/site-links";
import { pageName, speciesSlug } from "@/lib/species";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { blogLanguages, listPosts, readPost } from "@/lib/blog";
import { priceFloors } from "@/lib/real-prices";
import { COUNTRIES } from "@/lib/countries";
import { ArticleTracker, AvailableNow } from "@/components/ConversionCtas";
import { SITE, blogCanonicalCountry, blogUrl, ldJson, breadcrumbLd } from "@/lib/seo";

const abs = (u: string) => (u.startsWith("http") ? u : `${SITE}${u}`);

/** Articles are files of the repository: they only change with a deploy, so every page is built ahead and never
 *  re-rendered while the site runs (on Cloudflare the running site has no content/ folder to read). */
export const revalidate = false;
export const dynamicParams = false;
/** One page per article and per country where its language is spoken (the canonical address stays the language's home country). */
export function generateStaticParams() {
  const langs = new Set(blogLanguages());
  return Object.values(COUNTRIES).flatMap((c) => c.languages.filter((l) => langs.has(l))
    .flatMap((lang) => listPosts(lang).map((p) => ({ lang, country: c.code.toLowerCase(), slug: p.slug }))));
}
/** The slug arrives percent-encoded from a request and plain when the page is built in advance: one spelling for the addresses we print. */
const enc = (slug: string) => encodeURI(decodeURIComponent(slug));
type P = { params: Promise<{ lang: string; country: string; slug: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, country, slug } = await params;
  const post = readPost(lang, decodeURIComponent(slug));
  if (!post) return {};
  const url = `${SITE}/${lang}/${country}/blog/${enc(slug)}`;
  return {
    title: post.title, description: post.description,
    // the same article is served in every country of its language: one canonical URL (the language's home country), no hreflang
    alternates: { canonical: blogUrl(lang, blogCanonicalCountry(lang), decodeURIComponent(slug)) },
    openGraph: { type: "article", title: post.title, description: post.description, url, siteName: "Televet", publishedTime: post.published, modifiedTime: post.modified, images: post.images.length ? [{ url: abs(post.images[0].url), alt: post.images[0].alt || post.title }] : undefined },
    twitter: { card: "summary_large_image", title: post.title, description: post.description },
  };
}

export default async function BlogPost({ params }: P) {
  const { lang, country, slug } = await params;
  // prices in the text are those vets really offer in this country, at the time the page is built
  const post = readPost(lang, decodeURIComponent(slug), { floors: await priceFloors(country), locale: `${lang}-${country.toUpperCase()}` });
  if (!post) notFound();
  const url = `${SITE}/${lang}/${country}/blog/${enc(slug)}`;
  const ld = {
    "@context": "https://schema.org", "@type": "BlogPosting", headline: post.title, description: post.description, inLanguage: lang,
    datePublished: post.published, dateModified: post.modified, mainEntityOfPage: url, image: post.images.length ? post.images.map((i) => ({ "@type": "ImageObject", url: abs(i.url), caption: i.alt || undefined })) : undefined,
    author: { "@type": "Organization", name: "Televet" }, publisher: { "@type": "Organization", name: "Televet", logo: { "@type": "ImageObject", url: `${SITE}/logo.png` } },
  };
  return (
    <main className="wrap narrow prose">
      {post.images.some((i) => i.url.startsWith("https://images.unsplash.com")) && <link rel="preconnect" href="https://images.unsplash.com" />}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(ld) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbLd([{ name: "Televet", url: `${SITE}/${lang}/${country}/` }, { name: "Blog", url: `${SITE}/${lang}/${country}/blog` }, { name: post.title, url }])) }} />
      <article>
        <header className="post-head">
          <nav aria-label="breadcrumb"><a href={`/${lang}/${country}/`}>Televet</a> › <a href={`/${lang}/${country}/blog`}>Blog</a></nav>
          {post.category && <p className="post-chip">{post.category}</p>}
          <h1>{post.title}</h1>
          <p className="post-meta"><span>{post.author}</span><time dateTime={post.published}>{new Date(post.published).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" })}</time><span>{Math.max(1, Math.round(post.html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length / 230))} min</span></p>
        </header>
        {/* the "available now" box goes after the introduction, before the first section */}
        {(() => { const i = post.html.indexOf("<h2"); return i > 0 ? <><div dangerouslySetInnerHTML={{ __html: post.html.slice(0, i) }} /><AvailableNow lang={lang} country={country} /><div dangerouslySetInnerHTML={{ __html: post.html.slice(i) }} /></>
          : <><div dangerouslySetInnerHTML={{ __html: post.html }} /><AvailableNow lang={lang} country={country} /></>; })()}
        <ArticleTracker slug={post.slug} />
      </article>
      {(() => { const L = linkCopy(lang, country), base = `/${lang}/${country}`, sp = speciesOfPost(post), more = relatedPosts(lang, slug, 5); return (
        <aside className="see-also">
          <p className="link-row"><a className="btn" href={serviceHref(base, lang, "video")}>{L.video}</a> <a className="btn btn-quiet" href={serviceHref(base, lang, "home")}>{L.home} →</a>{sp && <a className="btn btn-quiet" href={`${base}/${speciesSlug(sp, lang)}`}>{pageName(sp, lang)} →</a>}</p>
          {more.length > 0 && <><h2>{L.seeAlso}</h2><ul className="link-grid one">{more.map((p) => <li key={p.slug}><a href={`${base}/blog/${encodeURIComponent(p.slug)}`}>{p.title}</a></li>)}</ul></>}
          <p><a href={`${base}/blog`}>{L.allGuides} →</a></p>
        </aside>); })()}
    </main>
  );
}
