// Puts the blog DRAFTS (content/blog-drafts) where the running site can read them: public/draft-data/<lang>/<slug>.json
// (one draft: front matter + text + the fingerprint of its file), public/draft-data/<lang>.json (the list of a language)
// and index.json (how many).
// Drafts are not articles of the blog: they wait for a vet's review. The site shows them on pages apart
// (/<lang>/<country>/blog/brouillons), out of the blog, the sitemaps and the search engines. Why files and not pages
// built ahead: 2,000 long pages would triple the build; a draft is read by a few people, so it is rendered when asked.
// Run when the site is built (package.json, "prebuild"). Written at build time, never committed (.gitignore).
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { AMOUNT, fingerprint } from "./publish-approved.mjs";

const SRC = path.join(process.cwd(), "content", "blog-drafts"), OUT = path.join(process.cwd(), "public", "draft-data");
const asDate = (v) => (v instanceof Date ? v.toISOString() : String(v ?? ""));
const PHOTO = /photo-[0-9]+-[0-9a-f]+/g;

/**
 * Which drafts are the same article in another language. A localized version reuses pictures of its French original
 * (another cover, same set), so a draft belongs to the French draft it shares the most pictures with.
 * drafts: [{ lang, slug, photos: Set<string> }] → Map "lang/slug" → { fr: slug, en: slug, … } (itself included).
 */
export function versionsOf(drafts) {
  const byPhoto = new Map();
  for (const d of drafts) if (d.lang === "fr") for (const p of d.photos) { if (!byPhoto.has(p)) byPhoto.set(p, new Set()); byPhoto.get(p).add(d.slug); }
  const groups = new Map(drafts.filter((d) => d.lang === "fr").map((d) => [d.slug, { fr: d.slug }]));
  const alone = new Map();
  for (const d of drafts) {
    if (d.lang === "fr") continue;
    const votes = new Map();
    for (const p of d.photos) for (const fr of byPhoto.get(p) ?? []) votes.set(fr, (votes.get(fr) ?? 0) + 1);
    const best = [...votes.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
    if (best && !groups.get(best[0])[d.lang]) groups.get(best[0])[d.lang] = d.slug; else alone.set(`${d.lang}/${d.slug}`, { [d.lang]: d.slug });
  }
  const out = new Map(alone);
  for (const g of groups.values()) for (const [lang, slug] of Object.entries(g)) out.set(`${lang}/${slug}`, g);
  return out;
}

export function build(src = SRC, out = OUT) {
  fs.rmSync(out, { recursive: true, force: true });
  if (!fs.existsSync(src)) return {};
  const langs = fs.readdirSync(src, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  const all = [];
  for (const lang of langs) for (const f of fs.readdirSync(path.join(src, lang)).filter((x) => x.endsWith(".md")).sort()) {
    const slug = f.slice(0, -3);
    if (!/^[a-z0-9-]+$/.test(slug)) { console.warn(`draft left out (its address has other characters than letters, digits and hyphens): ${lang}/${f}`); continue; }
    const raw = fs.readFileSync(path.join(src, lang, f), "utf8"), { data, content } = matter(raw);
    // hash: what a vet's approval is tied to. held: the text quotes an amount by hand, so it cannot be approved yet.
    all.push({ lang, slug, content, hash: fingerprint(raw), held: raw.split("\n").some((l) => AMOUNT.test(l)), photos: new Set(`${data.cover ?? ""}\n${content}`.match(PHOTO) ?? []),
      meta: { slug, lang, title: String(data.title ?? slug), description: String(data.description ?? ""), published: asDate(data.published), modified: asDate(data.modified), author: String(data.author ?? ""), category: String(data.category ?? ""), cover: String(data.cover ?? "") } });
  }
  const versions = versionsOf(all), counts = {};
  for (const lang of langs) {
    fs.mkdirSync(path.join(out, lang), { recursive: true });
    const rows = [];
    for (const d of all.filter((x) => x.lang === lang)) {
      const v = versions.get(`${lang}/${d.slug}`) ?? { [lang]: d.slug };
      fs.writeFileSync(path.join(out, lang, `${d.slug}.json`), JSON.stringify({ ...d.meta, versions: v, hash: d.hash, held: d.held, content: d.content }));
      rows.push([d.slug, d.meta.title, d.meta.category, d.content.split(/\s+/).filter(Boolean).length, Object.keys(v).length, d.hash]);
    }
    rows.sort((a, b) => a[2].localeCompare(b[2], lang) || a[1].localeCompare(b[1], lang));
    fs.writeFileSync(path.join(out, `${lang}.json`), JSON.stringify(rows));
    counts[lang] = rows.length;
  }
  fs.writeFileSync(path.join(out, "index.json"), JSON.stringify({ built: new Date().toISOString(), counts }));
  return counts;
}

if (process.argv[1]?.endsWith("build-drafts.mjs")) {
  const counts = build();
  console.log("blog drafts ready:", Object.entries(counts).map(([l, n]) => `${l} ${n}`).join(", ") || "none");
}
