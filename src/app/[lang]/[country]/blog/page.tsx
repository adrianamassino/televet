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
/** Title and description of the list of articles, in the language of the page (the French ones are unchanged). */
const BLOG_META: Record<string, { title: string; desc: string }> = {
  fr: { title: "Blog — Conseils vétérinaires | Televet", desc: "Guides et conseils de vétérinaires pour la santé de votre chien, chat ou NAC." },
  it: { title: "Blog — Consigli veterinari | Televet", desc: "Guide e consigli dei veterinari per la salute di cane, gatto e piccoli animali." },
  en: { title: "Blog — Veterinary advice | Televet", desc: "Guides and advice from vets for the health of your dog, cat or small pet." },
  es: { title: "Blog — Consejos veterinarios | Televet", desc: "Guías y consejos de veterinarios para la salud de tu perro, gato o animal exótico." },
  pl: { title: "Blog — Porady weterynaryjne | Televet", desc: "Poradniki i wskazówki weterynarzy dotyczące zdrowia psa, kota i małych zwierząt." },
  pt: { title: "Blog — Conselhos veterinários | Televet", desc: "Guias e conselhos de veterinários para a saúde do seu cão, gato ou pequeno animal." },
  de: { title: "Blog — Tierärztliche Ratgeber | Televet", desc: "Ratgeber und Tipps von Tierärzten für die Gesundheit von Hund, Katze und Kleintier." },
  nl: { title: "Blog — Advies van dierenartsen | Televet", desc: "Gidsen en advies van dierenartsen voor de gezondheid van je hond, kat of kleine huisdier." },
};

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { lang, country } = await params;
  const m = BLOG_META[lang] ?? BLOG_META.en;
  return pageMetadata({ title: m.title, description: m.desc, lang, country, path: (l, c) => `/${l}/${c.toLowerCase()}/blog`, onlyCountry: country.toUpperCase(), index: listPosts(lang).length > 0 });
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
