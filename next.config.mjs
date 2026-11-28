import fs from "node:fs";
import path from "node:path";

/** @type {import('next').NextConfig} */
/** Wix language prefix → country of the new site where that language lives. Keep in step with scripts/import-wix-blog.ts. */
const HOME = { fr: "fr", it: "it", es: "es", pt: "pt", en: "gb", pl: "pl", de: "de", nl: "be" };
/** Old Wix languages with no version on the new site: sent to the English one. */
const OTHER_LANGS = ["ar", "ru", "bn", "zh", "ja", "hi", "tr", "uk"];

/** One 301 per migrated article, read from content/blog/<lang>/<slug>.md (/post/<slug> → /fr/fr/blog/<slug>, /pl/post/<slug> → /pl/pl/blog/<slug>). */
function wixPostRedirects() {
  const root = path.join(process.cwd(), "content", "blog");
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) =>
    fs.readdirSync(path.join(root, d.name)).filter((f) => f.endsWith(".md")).map((f) => {
      const slug = f.slice(0, -3);
      const cc = HOME[d.name] ?? d.name;
      return { source: d.name === "fr" ? `/post/${slug}` : `/${d.name}/post/${slug}`, destination: `/${d.name}/${cc}/blog/${slug}`, permanent: true };
    }));
}

const nextConfig = {
  reactStrictMode: true,
  images: { formats: ["image/avif", "image/webp"] },
  // 301 redirects from the current Wix site so existing Google rankings are kept
  async redirects() {
    return [
      { source: "/veterinaire", destination: "/fr/fr/pro", permanent: true },
      { source: "/services-veterinaires-1-2", destination: "/fr/fr/", permanent: true },
      { source: "/blog", destination: "/fr/fr/blog", permanent: true },
      // Wix category/tag pages have no equivalent: send them to the blog index
      { source: "/blog/categories/:path*", destination: "/fr/fr/blog", permanent: true },
      { source: "/blog/tags/:path*", destination: "/fr/fr/blog", permanent: true },
      // every Wix language version: home, blog, tags, pro page (the Polish home alone brings hundreds of clicks a month)
      ...Object.entries(HOME).filter(([l]) => l !== "fr").flatMap(([l, cc]) => [
        { source: `/${l}`, destination: `/${l}/${cc}/`, permanent: true },
        { source: `/${l}/blog`, destination: `/${l}/${cc}/blog`, permanent: true },
        { source: `/${l}/blog/:kind(categories|tags)/:path*`, destination: `/${l}/${cc}/blog`, permanent: true },
        { source: `/${l}/veterinaire`, destination: `/${l}/${cc}/pro`, permanent: true },
      ]),
      ...OTHER_LANGS.flatMap((l) => [
        { source: `/${l}`, destination: "/en/gb/", permanent: true },
        { source: `/${l}/:path*`, destination: "/en/gb/", permanent: true },
      ]),
      ...wixPostRedirects(),
    ];
  },
};
export default nextConfig;
