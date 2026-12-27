import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync, existsSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
// @ts-expect-error a build script, plain JavaScript
import { build, versionsOf } from "../scripts/build-drafts.mjs";
import { DRAFT_COPY, DRAFT_LANGS, LANG_NAME, readDraft } from "../src/lib/drafts";
import { BLOG_HOME } from "../src/lib/seo";

const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = path.join(dir, f); return statSync(p).isDirectory() ? walk(p) : [p]; });

test("drafts: a localized version belongs to the French draft it shares its pictures with", () => {
  const d = (lang: string, slug: string, ...photos: string[]) => ({ lang, slug, photos: new Set(photos) });
  const v = versionsOf([d("fr", "chat-a", "p1", "p2", "p3"), d("fr", "chien-b", "p4", "p5"), d("en", "cat-a", "p2"), d("it", "gatto-a", "p3", "p9"), d("en", "dog-b", "p5", "p4"), d("de", "allein", "p77"), d("it", "gatto-doppio", "p1")]);
  assert.deepEqual(v.get("fr/chat-a"), { fr: "chat-a", en: "cat-a", it: "gatto-a" });
  assert.equal(v.get("en/cat-a"), v.get("fr/chat-a"), "every version of an article knows the others");
  assert.deepEqual(v.get("fr/chien-b"), { fr: "chien-b", en: "dog-b" });
  assert.deepEqual(v.get("de/allein"), { de: "allein" }, "no shared picture: it stands alone");
  assert.deepEqual(v.get("it/gatto-doppio"), { it: "gatto-doppio" }, "a second Italian version of the same article is not attached");
});

test("drafts: the build writes one file per draft, one list per language, and leaves out an address that is not plain", () => {
  const src = mkdtempSync(path.join(tmpdir(), "drafts-src-")), out = path.join(mkdtempSync(path.join(tmpdir(), "drafts-out-")), "draft-data");
  const md = (title: string, cat: string, cover: string, body: string) => `---\ntitle: "${title}"\ndescription: "d"\nlang: xx\nslug: "s"\npublished: 2026-12-10T12:00:00.000Z\nmodified: 2026-12-10T12:00:00.000Z\nauthor: "Adriana de Televet"\ncategory: "${cat}"\ncover: "${cover}"\n---\n${body}\n`;
  mkdirSync(path.join(src, "fr")); mkdirSync(path.join(src, "en"));
  writeFileSync(path.join(src, "fr", "chat-qui-tousse.md"), md("Chat qui tousse", "Santé chat", "https://images.unsplash.com/photo-111-aaa?x#ar=3x2", "Un deux trois.\n\n![alt](https://images.unsplash.com/photo-222-bbb?x#ar=3x2)"));
  writeFileSync(path.join(src, "fr", "âne.md"), md("Âne", "Autres", "", "texte"));
  writeFileSync(path.join(src, "en", "cat-coughing.md"), md("Cat coughing", "Cat health", "https://images.unsplash.com/photo-222-bbb?x#ar=3x2", "One two three four."));
  writeFileSync(path.join(src, "README.md"), "not a draft");
  assert.deepEqual(build(src, out), { en: 1, fr: 1 });
  assert.deepEqual(JSON.parse(readFileSync(path.join(out, "fr.json"), "utf8")), [["chat-qui-tousse", "Chat qui tousse", "Santé chat", 4, 2]]);
  const en = JSON.parse(readFileSync(path.join(out, "en", "cat-coughing.json"), "utf8"));
  assert.deepEqual(en.versions, { fr: "chat-qui-tousse", en: "cat-coughing" });
  assert.equal(en.title, "Cat coughing"); assert.equal(en.published, "2026-12-10T12:00:00.000Z"); assert.match(en.content, /One two three four\./);
  assert.ok(!existsSync(path.join(out, "fr", "âne.json")));
  assert.deepEqual(JSON.parse(readFileSync(path.join(out, "index.json"), "utf8")).counts, { en: 1, fr: 1 });
});

test("drafts: every draft of the repository has a plain address, a title and a text", () => {
  let n = 0;
  for (const lang of DRAFT_LANGS) for (const f of readdirSync(path.join("content/blog-drafts", lang)).filter((x) => x.endsWith(".md"))) {
    assert.match(f, /^[a-z0-9-]+\.md$/, `${lang}/${f}`); n++;
  }
  assert.ok(n >= 2085, `${n} drafts`);
  assert.deepEqual([...DRAFT_LANGS].sort(), readdirSync("content/blog-drafts", { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort());
});

test("drafts: only a plain address is ever read", async () => {
  for (const bad of ["../index", "..%2F..%2Fsecret", "a/b", "A", "x.json", "", "a".repeat(200)]) assert.equal(await readDraft("fr", bad), null, bad);
  assert.equal(await readDraft("xx", "chat"), null);
});

test("drafts are not articles: never indexed, never linked from the site, never in a sitemap or in llms.txt", () => {
  const list = readFileSync("src/app/[lang]/[country]/blog/brouillons/page.tsx", "utf8"), one = readFileSync("src/app/[lang]/[country]/blog/brouillons/[slug]/page.tsx", "utf8");
  for (const src of [list, one]) {
    assert.match(src, /robots: \{ index: false, follow: false \}/);
    assert.match(src, /export const dynamic = "force-dynamic";/);
    assert.doesNotMatch(src, /canonical|ldJson|ArticleTracker|AvailableNow|generateStaticParams/);
  }
  assert.match(one, /\{C\.notice\}/, "the notice is on every draft");
  assert.match(readFileSync("public/_headers", "utf8"), /\/draft-data\/\*\n  X-Robots-Tag: noindex, nofollow/);
  assert.match(readFileSync(".gitignore", "utf8"), /^public\/draft-data$/m, "written at build time, never committed");
  assert.match(readFileSync("package.json", "utf8"), /"prebuild": "[^"]*node scripts\/build-drafts\.mjs/);
  // nothing else of the site knows the address of the drafts
  const mine = new Set(["src/app/[lang]/[country]/blog/brouillons/page.tsx", "src/app/[lang]/[country]/blog/brouillons/[slug]/page.tsx", "src/lib/drafts.ts"]);
  for (const f of walk("src").filter((x) => /\.(ts|tsx|mjs)$/.test(x) && !mine.has(x.split(path.sep).join("/")))) assert.doesNotMatch(readFileSync(f, "utf8"), /brouillons|draft-data|blog-drafts/, f);
});

test("drafts: the pages speak the eight languages of the site", () => {
  const keys = Object.keys(DRAFT_COPY.fr).sort();
  for (const l of DRAFT_LANGS) {
    assert.deepEqual(Object.keys(DRAFT_COPY[l] ?? {}).sort(), keys, l);
    assert.ok(LANG_NAME[l] && BLOG_HOME[l], l);
    if (l !== "en") for (const k of ["title", "lead", "notice", "all", "versions"] as const) assert.notEqual(DRAFT_COPY[l][k], DRAFT_COPY.en[k], `${l}.${k}`);
    for (const n of [1, 2, 5, 22, 300]) assert.match(DRAFT_COPY[l].count(n), new RegExp(`^${n} `));
  }
  assert.equal(DRAFT_COPY.pl.count(22), "22 wersje robocze"); assert.equal(DRAFT_COPY.pl.count(255), "255 wersji roboczych"); assert.equal(DRAFT_COPY.pl.langs(8), "8 języków");
  assert.doesNotMatch(DRAFT_COPY.de.lead + DRAFT_COPY.de.notice, /\b(du|dein|dich)\b/i); assert.doesNotMatch(DRAFT_COPY.nl.lead + DRAFT_COPY.nl.notice, /\b(je|jij|jouw)\b/i);
});
