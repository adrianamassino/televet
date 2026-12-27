// Writes src/generated/blog-index.json: title, dates and cover of every published article, per language.
// The site reads this list instead of the content/ folder while it runs: on Cloudflare Workers there is no project
// folder to read at request time. Article pages themselves are built ahead from the Markdown files (see src/lib/blog.ts).
// Run by `npm run dev` and `npm run build`; tests/blog-index.test.ts fails when the committed file is out of date.
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

const root = path.join(process.cwd(), "content", "blog");
const out = path.join(process.cwd(), "src", "generated", "blog-index.json");
const asDate = (v) => (v instanceof Date ? v.toISOString() : String(v ?? ""));

// Same rules as postImages()/unsplashAt() in src/lib/blog.ts.
const isUnsplash = (src) => /^https:\/\/images\.unsplash\.com\//.test(src);
const unsplashAt = (src, w) => { const u = new URL(src); u.hash = ""; for (const k of ["w", "h", "fm", "q", "fit", "auto", "crop", "cs"]) u.searchParams.delete(k);
  u.searchParams.set("w", String(w)); u.searchParams.set("fm", "webp"); u.searchParams.set("q", "72"); u.searchParams.set("fit", "max"); return u.toString(); };
const IMG_MD = /!\[([^\]]*)\]\((\S+?)(?:\s+"([^"]*)")?\)/g;
function imageUrls(content, cover) {
  const out = [], seen = new Set();
  const add = (url) => { if (!url || seen.has(url)) return; seen.add(url); out.push(isUnsplash(url) ? unsplashAt(url, 1200) : url); };
  for (const m of content.matchAll(IMG_MD)) add(m[2]);
  if (cover && !seen.has(cover)) out.unshift(isUnsplash(cover) ? unsplashAt(cover, 1200) : cover);
  return out;
}

const langs = fs.existsSync(root) ? fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort() : [];
const posts = {}, images = {};
for (const lang of langs) {
  images[lang] = {};
  posts[lang] = fs.readdirSync(path.join(root, lang)).filter((f) => f.endsWith(".md")).map((f) => {
    const { data, content } = matter(fs.readFileSync(path.join(root, lang, f), "utf8"));
    images[lang][f.slice(0, -3)] = imageUrls(content, String(data.cover ?? ""));
    return {
      slug: f.slice(0, -3), lang, title: String(data.title), description: String(data.description ?? ""), published: asDate(data.published), modified: asDate(data.modified),
      author: String(data.author ?? "Dr. Televet"), category: String(data.category ?? ""), cover: String(data.cover ?? ""),
    };
  }).sort((a, b) => b.published.localeCompare(a.published) || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
}
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ langs, posts, images }, null, 1) + "\n");
console.log("blog index ready:", langs.map((l) => `${l} ${posts[l].length}`).join(", "));
