import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { marked } from "marked";
import { linkButtons, withCtas } from "./blog-cta";
import INDEX from "@/generated/blog-index.json";
import { fillPrices, type Floors } from "@/lib/real-prices";

const ROOT = path.join(process.cwd(), "content", "blog");

export type PostImage = { url: string; alt: string };
export type Post = { slug: string; lang: string; title: string; description: string; published: string; modified: string; author: string; category: string; cover: string };

/* ---------- Images: SEO-friendly markup for every picture of an article ----------
 * Markdown `![alt](src "caption")`. A caption written `unsplash:username:Full Name` becomes the photographer credit
 * required by Unsplash (photos are served from Unsplash's CDN, as its API guidelines ask). Every image gets its real
 * width/height (no layout shift), lazy loading after the first one, and, for Unsplash, a responsive WebP srcset. */
const PUBLIC = path.join(process.cwd(), "public");
const DIMS = new Map<string, [number, number] | null>();
/** Width and height of a local WebP/PNG/JPEG, read from its header (no image library at render time). */
export function localSize(src: string): [number, number] | null {
  if (DIMS.has(src)) return DIMS.get(src)!;
  let out: [number, number] | null = null;
  try {
    const file = path.join(PUBLIC, decodeURIComponent(src.split("?")[0]));
    if (file.startsWith(PUBLIC) && fs.existsSync(file)) {
      const b = fs.readFileSync(file);
      if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") {
        const k = b.toString("ascii", 12, 16);
        if (k === "VP8X") out = [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
        else if (k === "VP8 ") out = [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
        else if (k === "VP8L") { const n = b.readUInt32LE(21); out = [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)]; }
      } else if (b.readUInt32BE(0) === 0x89504e47) out = [b.readUInt32BE(16), b.readUInt32BE(20)];
      else if (b[0] === 0xff && b[1] === 0xd8) {
        for (let i = 2; i < b.length - 9;) { if (b[i] !== 0xff) break; const m = b[i + 1], len = b.readUInt16BE(i + 2);
          if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) { out = [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; break; } i += 2 + len; }
      }
    }
  } catch { out = null; }
  DIMS.set(src, out);
  return out;
}
const isUnsplash = (src: string) => /^https:\/\/images\.unsplash\.com\//.test(src);
/** Same Unsplash photo at a given width, WebP, sensible quality. */
export const unsplashAt = (src: string, w: number) => { const u = new URL(src); u.hash = ""; for (const k of ["w", "h", "fm", "q", "fit", "auto", "crop", "cs"]) u.searchParams.delete(k);
  u.searchParams.set("w", String(w)); u.searchParams.set("fm", "webp"); u.searchParams.set("q", "72"); u.searchParams.set("fit", "max"); return u.toString(); };
const CREDIT: Record<string, string> = { fr: "Photo", it: "Foto", es: "Foto", pt: "Foto", pl: "Zdjęcie", de: "Foto", nl: "Foto", en: "Photo" };
const attr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const UTM = "utm_source=televet&amp;utm_medium=referral";

function figure(src: string, alt: string, caption: string | null, n: number, lang: string): string {
  const first = n === 0, load = first ? ' fetchpriority="high"' : ' loading="lazy"';
  let img: string;
  if (isUnsplash(src)) {
    const m = /#ar=(\d+)x(\d+)$/.exec(src), [w, h] = m ? [Number(m[1]), Number(m[2])] : [3, 2];
    const set = [480, 800, 1200].map((x) => `${unsplashAt(src, x)} ${x}w`).join(", ");
    img = `<img src="${attr(unsplashAt(src, 1200))}" srcset="${attr(set)}" sizes="(max-width: 760px) 100vw, 720px" width="1200" height="${Math.round(1200 * h / w)}" alt="${attr(alt)}" decoding="async"${load}>`;
  } else {
    const d = localSize(src);
    img = `<img src="${attr(src)}" alt="${attr(alt)}"${d ? ` width="${d[0]}" height="${d[1]}"` : ""} decoding="async"${load}>`;
  }
  let cap = "";
  const u = caption ? /^unsplash:([^:]+):(.+)$/.exec(caption) : null;
  if (u) cap = `<figcaption>${CREDIT[lang] ?? CREDIT.en}${lang === "fr" ? " :" : ":"} <a href="https://unsplash.com/@${attr(u[1])}?${UTM}" rel="nofollow noopener" target="_blank">${attr(u[2])}</a> / <a href="https://unsplash.com/?${UTM}" rel="nofollow noopener" target="_blank">Unsplash</a></figcaption>`;
  else if (caption) cap = `<figcaption>${attr(caption)}</figcaption>`;
  return `<figure class="post-fig">${img}${cap}</figure>`;
}
const IMG_MD = /!\[([^\]]*)\]\((\S+?)(?:\s+"([^"]*)")?\)/g;
/** Every picture of an article (cover first), with its alt text: for structured data and the image sitemap. */
export function postImages(content: string, cover: string): PostImage[] {
  const out: PostImage[] = [], seen = new Set<string>();
  const add = (url: string, alt: string) => { if (!url || seen.has(url)) return; seen.add(url); out.push({ url: isUnsplash(url) ? unsplashAt(url, 1200) : url, alt }); };
  for (const m of content.matchAll(IMG_MD)) add(m[2], m[1]);
  if (cover && !seen.has(cover)) out.unshift({ url: isUnsplash(cover) ? unsplashAt(cover, 1200) : cover, alt: "" });
  return out;
}
/** Real prices of the country the article is shown in (see src/lib/real-prices.ts). Without them every price part is dropped. */
export type PostPrices = { floors: Floors | null; locale: string };
/** Markdown → HTML with the image markup above (a picture alone on its line becomes a <figure>).
 *  Prices are put in first: an article never carries an amount typed by hand, only {video} / {home}. */
export function renderPost(content: string, lang: string, prices?: PostPrices): string {
  let n = 0;
  // the site of the country the article is shown in (fr-BE → /fr/be); without a country, the language's own
  const cc = /^[a-z]{2}-([A-Z]{2})$/.exec(prices?.locale ?? "")?.[1]?.toLowerCase() ?? (lang === "en" ? "gb" : lang === "pt" ? "pt" : lang === "de" ? "de" : lang === "nl" ? "nl" : lang === "pl" ? "pl" : lang === "it" ? "it" : lang === "es" ? "es" : "fr");
  const md = withCtas(fillPrices(content, prices?.floors, prices?.locale ?? lang), lang, `/${lang}/${cc}`).replace(/^[ \t]*!\[([^\]]*)\]\((\S+?)(?:\s+"([^"]*)")?\)[ \t]*$/gm, (_m, alt: string, src: string, cap?: string) => `\n${figure(src, alt, cap ?? null, n++, lang)}\n`);
  return linkButtons(marked.parse(md, { async: false }) as string);
}

const asDate = (v: unknown) => (v instanceof Date ? v.toISOString() : String(v ?? ""));

/** The running site has no content/ folder to read (Cloudflare Workers): lists come from the index written at build
 *  time by scripts/build-blog-index.mjs. Outside production the folder is read directly, so edits show at once. */
const BUILT = process.env.NODE_ENV === "production";
const byDateThenSlug = (a: Post, b: Post) => b.published.localeCompare(a.published) || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0);

export function blogLanguages(): string[] {
  if (BUILT) return INDEX.langs.slice();
  return fs.existsSync(ROOT) ? fs.readdirSync(ROOT, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort() : [];
}

/** Title, dates and cover of an article, from its front matter only (the text is not converted to HTML). */
function postMeta(lang: string, slug: string, data: Record<string, unknown>): Post {
  return {
    slug, lang, title: String(data.title), description: String(data.description ?? ""), published: asDate(data.published), modified: asDate(data.modified),
    author: String(data.author ?? "Dr. Televet"), category: String(data.category ?? ""), cover: String(data.cover ?? ""),
  };
}

/** Lists are asked on every page (footer links, home, related articles) and articles only change with a deploy. */
export function listPosts(lang: string): Post[] {
  if (BUILT) return ((INDEX.posts as Record<string, Post[]>)[lang] ?? []).slice();
  const dir = path.join(ROOT, lang);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith(".md"))
    .map((f) => postMeta(lang, f.slice(0, -3), matter(fs.readFileSync(path.join(dir, f), "utf8")).data))
    .sort(byDateThenSlug);
}

/** Addresses of an article's pictures (cover first), for the image sitemap. */
export function postImageUrls(lang: string, slug: string): string[] | undefined {
  if (BUILT) return ((INDEX.images as Record<string, Record<string, string[]>>)[lang] ?? {})[slug];
  return readPost(lang, slug)?.images.map((i) => i.url);
}

export function readPost(lang: string, slug: string, prices?: PostPrices): (Post & { html: string; images: PostImage[] }) | null {
  const file = path.join(ROOT, lang, `${slug}.md`);
  if (!path.resolve(file).startsWith(ROOT) || !fs.existsSync(file)) return null;
  const { data, content } = matter(fs.readFileSync(file, "utf8"));
  return { ...postMeta(lang, slug, data), html: renderPost(content, lang, prices), images: postImages(content, String(data.cover ?? "")) };
}

