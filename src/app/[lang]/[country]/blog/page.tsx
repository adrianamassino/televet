import type { Metadata } from "next";
import Link from "next/link";
import { blogLanguages, listPosts, localSize, unsplashAt } from "@/lib/blog";
import { COUNTRIES } from "@/lib/countries";
import PageHero from "@/components/PageHero";
import { blogCanonicalCountry, pageMetadata, SITE, ldJson, breadcrumbLd } from "@/lib/seo";

/** Articles are files of the repository: the list only changes with a deploy. Built ahead for every country of a language that has articles. */
export const revalidate = false;
export function generateStaticParams() {
  const langs = new Set(blogLanguages());
  return Object.values(COUNTRIES).flatMap((c) => c.languages.filter((l) => langs.has(l)).map((lang) => ({ lang, country: c.code.toLowerCase() })));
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
                <h3><Link prefetch={false} href={`/${lang}/${country}/blog/${p.slug}`}>{p.title}</Link></h3>
                <p>{p.description}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
