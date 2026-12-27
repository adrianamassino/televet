import fs from "node:fs";
import path from "node:path";

/** @type {import('next').NextConfig} */
/** Wix language prefix → country of the new site where that language lives. Keep in step with scripts/import-wix-blog.ts. */
const HOME = { fr: "fr", it: "it", es: "es", pt: "pt", en: "gb", pl: "pl", de: "de", nl: "be" };
/** Old Wix languages with no version on the new site: sent to the English one. */
const VIDEO = { it: "veterinario-online", en: "online-vet", es: "veterinario-online", pt: "veterinario-online", de: "online-tierarzt", pl: "weterynarz-online", nl: "online-dierenarts" };
const OTHER_LANGS = ["ar", "ru", "bn", "zh", "ja", "hi", "tr", "uk"];

/** One 301 per migrated article, read from content/blog/<lang>/<slug>.md (/post/<slug> → /fr/fr/blog/<slug>, /pl/post/<slug> → /pl/pl/blog/<slug>). */
function wixPostRedirects() {
  const root = path.join(process.cwd(), "content", "blog");
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) =>
    fs.readdirSync(path.join(root, d.name)).filter((f) => f.endsWith(".md")).map((f) => {
      const slug = f.slice(0, -3);
      const cc = HOME[d.name] ?? d.name;
      // browsers send accented letters percent-encoded (/post/%C3%A0-quelle…): the rule must use the same form
      const enc = encodeURIComponent(slug);
      return { source: d.name === "fr" ? `/post/${enc}` : `/${d.name}/post/${enc}`, destination: `/${d.name}/${cc}/blog/${enc}`, permanent: true };
    }));
}

const nextConfig = {
  reactStrictMode: true,
  // APP_URL must not end with a slash: every link is built as `${APP_URL}/path`, so "https://televet.co/" would give
  // "https://televet.co//fr/fr" in canonical tags, sitemaps, e-mails and OAuth callbacks. The cleaned value is used everywhere.
  ...(process.env.APP_URL ? { env: { APP_URL: process.env.APP_URL.replace(/\/+$/, "") } } : {}),
  // Pictures are served as the files they are (already WebP, sized for the page): on Cloudflare static files cost nothing,
  // while resizing on the fly would run code, or a paid image service, for every picture.
  images: { unoptimized: true },
  // Only https://televet.co may be indexed. Every other address the site answers on (the workers.dev test address,
  // a preview, app.televet.co) carries "noindex", whatever APP_URL says: a copy must never compete with the real site.
  async headers() {
    const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
    const indexable = (process.env.APP_URL || "https://televet.co").replace(/\/$/, "") === "https://televet.co";
    // Countries that exist but are not put forward (UNLISTED in src/lib/countries.ts: Madagascar, Bermuda) are never indexed.
    const unlisted = { source: "/:lang/:country(mg|bm)/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }] };
    return indexable ? [{ source: "/:path*", missing: [{ type: "host", value: "televet.co" }], headers: noindex }, unlisted] : [{ source: "/:path*", headers: noindex }];
  },
  // 301 redirects from the current Wix site so existing Google rankings are kept
  // A home is written without a final slash (/fr/fr): with one, Next answers with a second redirect to the form without.
  async redirects() {
    return [
      // one address only: www.televet.co always answers with a permanent redirect to televet.co (same page)
      { source: "/:path*", has: [{ type: "host", value: "www.televet.co" }], destination: "https://televet.co/:path*", permanent: true },
      { source: "/veterinaire", destination: "/fr/fr/pro", permanent: true },
      { source: "/services-veterinaires-1-2", destination: "/fr/fr", permanent: true },
      { source: "/blog", destination: "/fr/fr/blog", permanent: true },
      // Wix category/tag pages have no equivalent: send them to the blog index
      { source: "/blog/categories/:path*", destination: "/fr/fr/blog", permanent: true },
      { source: "/blog/tags/:path*", destination: "/fr/fr/blog", permanent: true },
      // every Wix language version: home, blog, tags, pro page (the Polish home alone brings hundreds of clicks a month)
      ...Object.entries(HOME).filter(([l]) => l !== "fr").flatMap(([l, cc]) => [
        { source: `/${l}`, destination: `/${l}/${cc}`, permanent: true },
        { source: `/${l}/blog`, destination: `/${l}/${cc}/blog`, permanent: true },
        { source: `/${l}/blog/:kind(categories|tags)/:path*`, destination: `/${l}/${cc}/blog`, permanent: true },
        { source: `/${l}/veterinaire`, destination: `/${l}/${cc}/pro`, permanent: true },
      ]),
      ...OTHER_LANGS.flatMap((l) => [
        { source: `/${l}`, destination: "/en/gb", permanent: true },
        { source: `/${l}/:path*`, destination: "/en/gb", permanent: true },
      ]),
      // old Wix service pages (still indexed, and linked from the articles)
      { source: "/home-a", destination: "/fr/fr", permanent: true },
      { source: "/services-veterinaires-:n(.*)", destination: "/fr/fr", permanent: true },
      { source: "/teleconsultation-veterinaire", destination: "/fr/fr/teleconsultation-veterinaire", permanent: true },
      { source: "/teleconsultation-veterinaire-:n(.*)", destination: "/fr/fr/teleconsultation-veterinaire", permanent: true },
      { source: "/veterinaire-a-domicile-paris", destination: "/fr/fr/veterinaire-a-domicile/paris", permanent: true },
      { source: "/ur/veterinaire-a-domicile", destination: "/fr/fr/veterinaire-a-domicile", permanent: true },
      { source: "/fr/fr/veterinaire-a-domicile/paris-1", destination: "/fr/fr/veterinaire-a-domicile/paris-1er", permanent: true },
      { source: "/blog/hashtags/:path*", destination: "/fr/fr/blog", permanent: true },
      // the remaining pages of the Wix pages-sitemap (checked 24 Dec 2026): legal texts, vet onboarding, partner and test pages
      { source: "/veterinaire-a-domicile", destination: "/fr/fr/veterinaire-a-domicile", permanent: true },
      { source: "/mentions-legales", destination: "/fr/fr/legal/terms", permanent: true },
      { source: "/politique-de-confidentialite-cgu", destination: "/fr/fr/legal/privacy", permanent: true },
      { source: "/veterinaire-parent", destination: "/fr/fr/pro", permanent: true },
      { source: "/vet-setup", destination: "/fr/fr/pro", permanent: true },
      { source: "/vet-setup-es", destination: "/es/es/pro", permanent: true },
      { source: "/vet-setup-it", destination: "/it/it/pro", permanent: true },
      { source: "/:p(partners|archos-yuko|animalis|veterinaire-pont-neuilly|blank|blank-1)", destination: "/fr/fr", permanent: true },
      ...Object.entries(HOME).filter(([l]) => l !== "fr").flatMap(([l, cc]) => [
        { source: `/${l}/services-veterinaires-:n(.*)`, destination: `/${l}/${cc}`, permanent: true },
        { source: `/${l}/teleconsult:rest(.*)`, destination: `/${l}/${cc}/${VIDEO[l]}`, permanent: true },
        { source: `/${l}/blog/hashtags/:path*`, destination: `/${l}/${cc}/blog`, permanent: true },
      ]),
      ...wixPostRedirects(),
    ];
  },
};
export default nextConfig;
