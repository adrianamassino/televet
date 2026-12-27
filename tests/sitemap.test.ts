import { test } from "node:test";
import assert from "node:assert/strict";
import { buildEntries, indexXml, PER_FILE, splitFiles, urlsetXml, type SitemapData } from "../src/lib/sitemap";

const data: SitemapData = {
  countries: ["FR", "IT", "AR"], faqLangs: ["fr", "it", "es"],
  blog: [{ lang: "en", posts: [{ slug: "x" }] }, { lang: "fr", posts: [] }],
  practices: [
    { id: "1", slug: "clinique-a", country: "FR", city: "Paris 11e", updated_at: "2026-11-01T10:00:00Z", services: [{ type: "home", active: true }, { type: "video", active: true }, { type: "clinic", active: false }], practitioners: [{ slug: "dr-x", active: true, approved: true }, { slug: "dr-y", active: true, approved: false }] },
    { id: "2", slug: "clinica-b", country: "IT", city: null, services: [{ type: "clinic", active: true }], practitioners: [] },
    { id: "3", slug: "hidden", country: "DE", city: "Berlin", services: [{ type: "home", active: true }], practitioners: [] },
  ],
  directoryCities: [{ country: "IT", city: "Milano" }, { country: "IT", city: "milano" }],
};
const entries = buildEntries(data), paths = entries.map((e) => e.path);

test("sitemap: only real pages of open countries", () => {
  assert.ok(paths.includes("/fr/fr/veterinaire/clinique-a") && paths.includes("/en/fr/veterinaire/clinique-a"));
  assert.ok(paths.includes("/fr/fr/veterinaire/clinique-a/dr-x"));
  assert.ok(!paths.some((p) => p.includes("dr-y")), "unapproved vet");
  assert.ok(!paths.some((p) => p.includes("hidden")), "country not published");
  assert.ok(paths.includes("/fr/fr/veterinaire-a-domicile/paris-11e"));
  assert.ok(!paths.some((p) => p.includes("clinique-veterinaire/")), "inactive service");
  assert.ok(!paths.some((p) => p.startsWith("/it/it/clinica-veterinaria/")), "no city → no city page");
  assert.ok(paths.includes("/it/it/clinica-veterinaria"));
  assert.ok(paths.includes("/it/it/annuaire/milano") && paths.filter((p) => p === "/it/it/annuaire/milano").length === 1);
  assert.ok(!paths.some((p) => p.startsWith("/en/en/")), "no /en/en/");
  assert.ok(!paths.some((p) => p.includes("/blog") && p.startsWith("/fr/")), "empty blog left out");
  assert.ok(paths.includes("/en/fr/blog/x"));
  assert.ok(!paths.includes("/es/ar/faq") === false && paths.includes("/es/ar/faq"));
});
test("sitemap: hreflang is reciprocal and self-referencing", () => {
  const byUrl = new Map(entries.map((e) => [`https://televet.co${e.path}`, e]));
  for (const e of entries) {
    const self = Object.values(e.alternates).map((u) => u.replace(/^https?:\/\/[^/]+/, ""));
    assert.ok(self.includes(e.path), `self link ${e.path}`);
    for (const u of self) { const other = entries.find((x) => x.path === u); assert.ok(other, `target exists ${u}`); assert.deepEqual(other!.alternates, e.alternates); }
  }
  assert.ok(byUrl.size > 0);
});
test("sitemap: files per version and kind, valid XML, split at the limit", () => {
  const files = splitFiles(entries);
  assert.ok(files.has("fr-fr/clinics-1") && files.has("en-fr/clinics-1") && files.has("it-it/directory-1"));
  const xml = urlsetXml(files.get("fr-fr/clinics-1")!);
  assert.match(xml, /<loc>[^<]+\/fr\/fr\/veterinaire\/clinique-a<\/loc><lastmod>2026-11-01T10:00:00.000Z<\/lastmod><xhtml:link rel="alternate" hreflang="en-FR"/);
  assert.match(indexXml(files), /<loc>[^<]+\/sitemaps\/fr-fr\/clinics-1\.xml<\/loc>/);
  const many = Array.from({ length: PER_FILE + 5 }, (_, i) => ({ kind: "clinics" as const, lang: "fr", country: "FR", path: `/fr/fr/veterinaire/c${i}`, alternates: {} }));
  const split = splitFiles(many);
  assert.equal(split.get("fr-fr/clinics-1")!.length, PER_FILE); assert.equal(split.get("fr-fr/clinics-2")!.length, 5);
});

test("sitemap: an article is listed once per language, at its canonical country", () => {
  const d: SitemapData = { ...data, countries: ["FR", "BE", "CH", "IT"], blog: [{ lang: "fr", posts: [{ slug: "a" }, { slug: "b" }] }, { lang: "it", posts: [{ slug: "c" }] }] };
  const p = buildEntries(d).map((e) => e.path);
  assert.ok(p.includes("/fr/fr/blog/a") && p.includes("/fr/fr/blog/b"), "French articles under France");
  assert.ok(!p.includes("/fr/be/blog/a") && !p.includes("/fr/ch/blog/a"), "no copies in Belgium or Switzerland");
  assert.ok(p.includes("/fr/be/blog") && p.includes("/fr/ch/blog"), "the blog index stays per country");
  assert.ok(p.includes("/it/it/blog/c") && !p.includes("/it/ch/blog/c"));
});
test("sitemap: files are cut by size as well as by count", () => {
  const big: string[] = Array.from({ length: 1000 }, (_, i) => `https://img.example/${"x".repeat(200)}${i}.jpg`);
  const many = Array.from({ length: 300 }, (_, i) => ({ kind: "blog" as const, lang: "fr", country: "FR", path: `/fr/fr/blog/p${i}`, alternates: { "fr-FR": `https://televet.co/fr/fr/blog/p${i}` }, images: big }));
  const files = splitFiles(many);
  assert.ok(files.size > 1, "more than one file");
  for (const list of files.values()) assert.ok(Buffer.byteLength(urlsetXml(list), "utf8") <= 45 * 1024 * 1024, "file under the byte limit");
  assert.equal([...files.values()].reduce((n, l) => n + l.length, 0), 300, "no entry lost");
});
test("seo: the site is indexable only at its final address", async () => {
  const { INDEXABLE, SITE } = await import("../src/lib/seo");
  assert.equal(INDEXABLE, SITE === "https://televet.co");
});

// 27/12/2026, Adriana: "Madagascar non lo fare, neanche Bermuda", and "ogni paese ispanohablante avesse la sua pagina".
import { readFileSync } from "node:fs";
import { COUNTRIES, UNLISTED } from "../src/lib/countries";
import { alternates, pageMetadata } from "../src/lib/seo";
test("unlisted countries are not shown to search engines; every other country is", () => {
  const home = (l: string, c: string) => `/${l}/${c.toLowerCase()}/`;
  const langs = (alternates("fr", "fr", home) as { languages: Record<string, string> }).languages;
  for (const cc of UNLISTED) {
    assert.ok(COUNTRIES[cc], `${cc} still exists: a vet there can sign up`);
    assert.equal(Object.keys(langs).some((k) => k.endsWith(`-${cc}`)), false, `no hreflang towards ${cc}`);
    assert.deepEqual(pageMetadata({ title: "t", description: "d", lang: COUNTRIES[cc].languages[0], country: cc.toLowerCase(), path: home }).robots, { index: false, follow: true });
    assert.match(readFileSync("next.config.mjs", "utf8"), new RegExp(`:country\\([a-z|]*\\b${cc.toLowerCase()}\\b[a-z|]*\\)`), `next.config.mjs sends noindex for ${cc}`);
  }
  for (const cc of Object.keys(COUNTRIES)) if (!UNLISTED.has(cc)) for (const l of COUNTRIES[cc].languages) assert.equal(langs[`${l}-${cc}`], `https://televet.co/${l}/${cc.toLowerCase()}/`, `${l}-${cc}`);
  assert.deepEqual((pageMetadata({ title: "t", description: "d", lang: "es", country: "pe", path: home }).robots as { index: boolean }).index, true);
  const e = buildEntries({ countries: ["FR", "MG", "BM", "PE", "BO"], faqLangs: [], blog: [], practices: [], directoryCities: [] });
  assert.equal(e.some((x) => /^\/[a-z]{2}\/(mg|bm)(\/|$)/.test(x.path)), false, "never in a sitemap, even if someone sets published in the database");
  const pe = e.find((x) => x.path === "/es/pe");
  assert.ok(pe && pe.alternates["es-PE"] && pe.alternates["es-BO"] && pe.alternates["fr-FR"], "Peru is listed with its hreflang");
});

// 27/12/2026: the home was listed as /fr/fr/ while the page names itself /fr/fr and the form with a slash is a redirect.
test("a home is written without a final slash everywhere search engines read it: sitemap, hreflang, llms.txt, old-address redirects", async () => {
  const e = buildEntries({ countries: ["FR", "ES"], faqLangs: [], blog: [], practices: [], directoryCities: [] });
  const homes = e.filter((x) => /^\/[a-z]{2}\/[a-z]{2}\/?$/.test(x.path));
  assert.deepEqual(homes.map((x) => x.path).sort(), ["/en/es", "/en/fr", "/es/es", "/fr/fr"]);
  for (const h of homes) for (const u of Object.values(h.alternates)) assert.doesNotMatch(u, /\/$/, u);
  assert.equal(e.some((x) => x.path.endsWith("/")), false, "no address of the sitemap ends with a slash");
  const cfg = readFileSync("next.config.mjs", "utf8");
  assert.doesNotMatch(cfg, /destination: ["`]\/[^"`]*\/["`]/, "a redirect to an address with a final slash is followed by a second redirect");
  const { buildLlms } = await import("../src/lib/llms");
  const text = buildLlms({ countries: ["FR", "ES"], practices: [], floors: {}, faqLangs: [], posts: {}, directory: [] } as never);
  assert.doesNotMatch(text, /\]\(https:\/\/televet\.co\/[a-z]{2}\/[a-z]{2}\/\)/, "llms.txt links the homes without a final slash");
});
