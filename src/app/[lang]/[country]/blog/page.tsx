import type { Metadata } from "next";
import Link from "next/link";
import { blogLanguages, listPosts, localSize, unsplashAt } from "@/lib/blog";
import PageHero from "@/components/PageHero";
import { blogCanonicalCountry, pageMetadata, SITE, ldJson, breadcrumbLd } from "@/lib/seo";

/** Articles are files of the repository: the list only changes with a deploy. Static page served by the CDN, refreshed at most once a day. */
export const revalidate = 86400;
/** Built in advance for the country Google sends each language to; the other countries are generated on their first visit. */
export function generateStaticParams() {
  return blogLanguages().map((lang) => ({ lang, country: blogCanonicalCountry(lang).toLowerCase() }));
}

type P = { params: Promise<{ lang: string; country: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, country } = await params;
  return pageMetadata({ title: "Blog — Conseils vétérinaires | Televet", description: "Guides et conseils de vétérinaires pour la santé de votre chien, chat ou NAC.", lang, country, path: (l, c) => `/${l}/${c}/blog`, onlyCountry: country.toUpperCase(), index: listPosts(lang).length > 0 });
}

export default async function BlogIndex({ params }: P) {
  const { lang, country } = await params;
  const posts = listPosts(lang);
  return (
    <main className="wrap narrow blog-index">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(breadcrumbLd([{ name: "Televet", url: `${SITE}/${lang}/${country}/` }, { name: "Blog", url: `${SITE}/${lang}/${country}/blog` }])) }} />
      <PageHero>
        <nav aria-label="breadcrumb"><a href={`/${lang}/${country}/`}>Televet</a> › Blog</nav>
        <h1>Blog</h1>
      </PageHero>
      <ul className="post-grid">
        {posts.map((p, i) => {
          // the cover of each guide: local pictures keep their own size, Unsplash ones are asked at card width
          const local = p.cover && !p.cover.startsWith("http") ? localSize(p.cover) : null;
          const src = !p.cover ? "" : p.cover.startsWith("https://images.unsplash.com") ? unsplashAt(p.cover, 640) : p.cover;
          return (
            <li key={p.slug} className="post-card">
              {src && <img src={src} alt="" width={local?.[0] ?? 640} height={local?.[1] ?? 400} loading={i < 2 ? "eager" : "lazy"} decoding="async" />}
              <div className="post-card-txt">
                <small className="post-meta">{p.category && <span className="post-chip">{p.category}</span>}<time dateTime={p.published}>{new Date(p.published).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" })}</time></small>
                <h3><Link href={`/${lang}/${country}/blog/${p.slug}`}>{p.title}</Link></h3>
                <p>{p.description}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
