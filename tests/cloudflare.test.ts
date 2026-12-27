import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { forgetKept, kept } from "../src/lib/kept";
import { visitorLocale } from "../src/lib/visitor-locale";

// What the site needs to run on Cloudflare Workers: no project folder at request time, no shared timed cache,
// Cloudflare's own request headers, and the payment signature check that works on that runtime.

test("blog index: the committed list of articles matches content/blog (run `node scripts/build-blog-index.mjs`)", async () => {
  const { blogLanguages, listPosts, readPost } = await import("../src/lib/blog");
  const index = JSON.parse(readFileSync("src/generated/blog-index.json", "utf8")) as { langs: string[]; posts: Record<string, { slug: string }[]>; images: Record<string, Record<string, string[]>> };
  assert.deepEqual(index.langs, blogLanguages(), "languages");
  for (const lang of index.langs) {
    const fresh = listPosts(lang);
    assert.deepEqual(index.posts[lang], fresh, `articles of ${lang}: titles, dates, covers and order`);
    for (const p of fresh) assert.deepEqual(index.images[lang][p.slug], readPost(lang, p.slug)!.images.map((i) => i.url), `pictures of ${lang}/${p.slug}`);
  }
});

test("blog: every article is built ahead for each country of its language, and nothing else is rendered later", () => {
  const src = readFileSync("src/app/[lang]/[country]/blog/[slug]/page.tsx", "utf8");
  assert.match(src, /export const dynamicParams = false;/);
  assert.match(src, /export const revalidate = false;/);
  assert.match(src, /Object\.values\(COUNTRIES\)\.flatMap/);
});

test("kept: one read per period, a fresh one afterwards, and a failure is never kept", async () => {
  forgetKept();
  let clock = 1_000_000, reads = 0;
  const read = async () => ++reads;
  assert.equal(await kept("k", 1000, read, () => clock), 1);
  assert.equal(await kept("k", 1000, read, () => clock), 1, "second call inside the period reuses the result");
  clock += 999;
  assert.equal(await kept("k", 1000, read, () => clock), 1);
  clock += 2;
  assert.equal(await kept("k", 1000, read, () => clock), 2, "after the period it is read again");
  assert.equal(await kept("other", 1000, read, () => clock), 3, "another key has its own result");
  let fail = true;
  const flaky = async () => { if (fail) throw new Error("database down"); return "ok"; };
  let tries = 0;
  const flakyCounted = async () => { tries++; return flaky(); };
  await assert.rejects(kept("flaky", 1000, flakyCounted, () => clock));
  await assert.rejects(kept("flaky", 1000, flakyCounted, () => clock), /database down/, "same error at once while the failure is fresh");
  assert.equal(tries, 1, "a database that does not answer is not asked again by every page");
  fail = false;
  clock += 30_001;
  assert.equal(await kept("flaky", 1000, flakyCounted, () => clock), "ok", "half a minute later it is tried again, and the failure was never kept as a result");
  assert.equal(tries, 2);
});

test("visitor country: Cloudflare's header sends each visitor to their own country", () => {
  const h = (o: Record<string, string>) => new Headers(o);
  assert.deepEqual(visitorLocale(h({ "cf-ipcountry": "CO", "accept-language": "es-CO,es;q=0.9" })), { lang: "es", country: "co" });
  assert.deepEqual(visitorLocale(h({ "cf-ipcountry": "IT", "accept-language": "it-IT,it;q=0.9" })), { lang: "it", country: "it" });
  assert.deepEqual(visitorLocale(h({ "cf-ipcountry": "BE", "accept-language": "nl-BE,nl;q=0.9,fr;q=0.8" })), { lang: "nl", country: "be" });
  // XX and T1 are Cloudflare's "unknown" and Tor values: fall back to the language
  assert.deepEqual(visitorLocale(h({ "cf-ipcountry": "XX", "accept-language": "pl" })), { lang: "pl", country: "pl" });
});

test("Stripe webhook: the signature is checked with the asynchronous call (the synchronous one throws on Cloudflare Workers)", () => {
  const src = readFileSync("src/app/api/webhooks/stripe/route.ts", "utf8");
  assert.match(src, /await stripe\(\)\.webhooks\.constructEventAsync\(body, sig, secret\)/);
  assert.doesNotMatch(src, /webhooks\.constructEvent\(/);
});

test("only https://televet.co is indexable: every other address carries noindex, and www redirects to it", async () => {
  const saved = process.env.APP_URL; delete process.env.APP_URL;
  try {
    // @ts-expect-error next.config.mjs is plain JavaScript, with no type declarations
    const cfg = (await import("../next.config.mjs")).default as { headers: () => Promise<{ source: string; missing?: { type: string; value: string }[]; headers: { key: string; value: string }[] }[]>; redirects: () => Promise<{ source: string; has?: { type: string; value: string }[]; destination: string; permanent: boolean }[]> };
    const [rule] = await cfg.headers();
    assert.deepEqual(rule.missing, [{ type: "host", value: "televet.co" }], "noindex applies to every address but televet.co");
    assert.deepEqual(rule.headers, [{ key: "X-Robots-Tag", value: "noindex, nofollow" }]);
    const [www] = await cfg.redirects();
    assert.deepEqual(www, { source: "/:path*", has: [{ type: "host", value: "www.televet.co" }], destination: "https://televet.co/:path*", permanent: true });
    process.env.APP_URL = "https://app.televet.co";
    const [all] = await cfg.headers();
    assert.equal(all.missing, undefined, "a site configured for another address is noindex everywhere");
  } finally { if (saved === undefined) delete process.env.APP_URL; else process.env.APP_URL = saved; }
});

test("building the site needs no secret key: public lists are read with the public key, the Stripe key at run time", () => {
  // towns are public data, read with the public key by the build script; the price list is read with the public key too
  assert.match(readFileSync("scripts/build-top-towns.mjs", "utf8"), /NEXT_PUBLIC_SUPABASE_ANON_KEY/);
  assert.doesNotMatch(readFileSync("scripts/build-top-towns.mjs", "utf8"), /SERVICE_ROLE/);
  assert.doesNotMatch(readFileSync("src/lib/site-links.ts", "utf8"), /adminClient/);
  assert.match(readFileSync("src/lib/real-prices.ts", "utf8"), /publicClient\(\)/);
  assert.match(readFileSync("src/app/m/pay/page.tsx", "utf8"), /export const dynamic = "force-dynamic";/);
});

test("Cloudflare config: nothing billed by use is bound to the site", () => {
  const cfg = readFileSync("wrangler.jsonc", "utf8").replace(/^\s*\/\/.*$/gm, "");
  const j = JSON.parse(cfg) as Record<string, unknown>;
  assert.equal(j.main, ".open-next/worker.js");
  assert.ok((j.compatibility_flags as string[]).includes("nodejs_compat"));
  assert.equal(j.keep_vars, true, "a publication must not erase the settings entered in the dashboard");
  assert.equal(j.vars, undefined, "no setting is written in the public repository");
  for (const k of ["r2_buckets", "kv_namespaces", "d1_databases", "durable_objects", "images", "queues", "ai"]) assert.equal(j[k], undefined, `${k} would add a usage-based service`);
  assert.match(readFileSync("next.config.mjs", "utf8"), /images: \{ unoptimized: true \}/);
  const logs = (j.observability as { logs?: { invocation_logs?: boolean } }).logs;
  assert.equal(logs?.invocation_logs, false, "one log line per request would grow with the traffic");
});

test("static files: Next's hashed files are kept a year by the browser", () => {
  const h = readFileSync("public/_headers", "utf8");
  assert.match(h, /^\/_next\/static\/\*\n  Cache-Control: public, max-age=31536000, immutable$/m);
});

test("pages rendered on request are not written to the read-only store, and that is not logged as an error", () => {
  const cfg = readFileSync("open-next.config.ts", "utf8");
  assert.match(cfg, /async set\(\) \{\}/);
  assert.match(cfg, /queue: \{ name: "none"/);
});

test("lists of vets: those Televet puts forward come first, then the soonest free time, then those with none", async () => {
  const { byFeaturedThenSoonest } = await import("../src/lib/featured");
  const t = (h: number) => Date.UTC(2026, 11, 28, h);
  const list = [
    { name: "tonight", first: t(18) },
    { name: "no free time", first: null },
    { name: "second put forward", featured: 2, first: null },
    { name: "tomorrow", first: t(33) },
    { name: "first put forward", featured: 1, first: t(40) },
    { name: "this morning", featured: null, first: t(9) },
  ];
  assert.deepEqual([...list].sort(byFeaturedThenSoonest).map((x) => x.name), ["first put forward", "second put forward", "this morning", "tonight", "tomorrow", "no free time"]);
  assert.equal(byFeaturedThenSoonest({ first: null }, { first: null }), 0, "two vets with no free time keep their order");
});

test("a practice put forward says so on its card, in every language of the results page", async () => {
  const { SR } = await import("../src/app/[lang]/[country]/recherche/copy");
  for (const [lang, s] of Object.entries(SR)) assert.ok(s.featured && s.featured.includes("Televet"), `label missing in ${lang}`);
  const page = readFileSync("src/app/[lang]/[country]/recherche/page.tsx", "utf8");
  assert.match(page, /p\.featured_rank != null && <p className="rs-feat">\{s\.featured\}<\/p>/);
  const sql = readFileSync("supabase/migrations/0024_featured_rank.sql", "utf8");
  assert.match(sql, /new\.featured_rank := old\.featured_rank;/, "a clinic cannot put itself forward with its own login");
});

test("pictures kept with the site get a full address for the apps and for structured data", async () => {
  const saved = process.env.APP_URL; delete process.env.APP_URL;
  try {
    const { absUrl, veterinaryCareLd } = await import("../src/lib/seo");
    assert.equal(absUrl("/photos/vets/dr-alain-pioger.webp"), "https://televet.co/photos/vets/dr-alain-pioger.webp");
    assert.equal(absUrl("photos/x.webp"), "https://televet.co/photos/x.webp");
    assert.equal(absUrl("https://static.wixstatic.com/media/a.webp"), "https://static.wixstatic.com/media/a.webp", "a full address is left as it is");
    assert.equal(absUrl(null), undefined); assert.equal(absUrl(""), undefined);
    assert.equal(veterinaryCareLd({ name: "X", url: "https://televet.co/fr/fr/veterinaire/x", country: "FR", image: "/photos/vets/x.webp" }).image, "https://televet.co/photos/vets/x.webp");
  } finally { if (saved !== undefined) process.env.APP_URL = saved; }
});

test("blog index: articles are not preloaded as they scroll into view (dozens of requests per visit otherwise)", () => {
  const src = readFileSync("src/app/[lang]/[country]/blog/page.tsx", "utf8");
  assert.equal((src.match(/<Link /g) ?? []).length, (src.match(/<Link prefetch=\{false\} /g) ?? []).length, "every link of the index opts out of the automatic preload");
});

test("a price of 0 € or 1 € left in an agenda is a placeholder: it is never announced as a price", async () => {
  const { isRealPrice, PRICE_FLOOR_CENTS } = await import("../src/lib/real-prices");
  assert.equal(PRICE_FLOOR_CENTS, 500);
  for (const c of [0, 100, 499, null, undefined]) assert.equal(isRealPrice(c as number), false, String(c));
  for (const c of [500, 1000, 8500]) assert.equal(isRealPrice(c), true, String(c));
  // every list of vets uses the same rule for the "from" price on a card (see tests/real-prices.test.ts for the rule itself)
  for (const f of ["src/app/[lang]/[country]/recherche/page.tsx", "src/app/[lang]/[country]/[service]/[city]/page.tsx", "src/app/[lang]/[country]/[service]/[city]/idf-page.tsx"])
    assert.match(readFileSync(f, "utf8"), /isOffered/, f);
});

test("towns of the footer and the home: written when the site is built, never counted in the database while it runs", async () => {
  const src = readFileSync("src/lib/site-links.ts", "utf8");
  assert.match(src, /import TOWNS from "@\/generated\/top-towns\.json"/);
  assert.doesNotMatch(src, /publicClient|adminClient|fetchAll|\.from\("cities"\)/, "no database read for the towns");
  const towns = JSON.parse(readFileSync("src/generated/top-towns.json", "utf8")) as Record<string, { name: string; slug: string; n: number }[]>;
  assert.deepEqual(towns.FR.slice(0, 4).map((t) => t.slug), ["paris", "marseille", "toulouse", "lyon"], "the biggest towns come first (they were names in A to C when one request stopped at 1,000 rows)");
  for (const [cc, list] of Object.entries(towns)) { assert.match(cc, /^[A-Z]{2}$/); assert.ok(list.length > 0 && list.length <= 24); for (let i = 1; i < list.length; i++) assert.ok(list[i - 1].n >= list[i].n, `${cc}: sorted by number of clinics`); }
  const { cityCounts, topCities } = await import("../src/lib/site-links");
  assert.deepEqual((await topCities("fr", 3)).map((t) => t.name), ["Paris", "Marseille", "Toulouse"]);
  assert.deepEqual(await cityCounts("zz"), []);
  // the build script reads in pages (the API stops at 1,000 rows), never empties the list, and leaves it alone for a local test database
  const script = readFileSync("scripts/build-top-towns.mjs", "utf8");
  assert.match(script, /offset=\$\{from\}&limit=1000/); assert.match(script, /the committed list is kept/); assert.match(script, /localhost\|127/);
  assert.match(readFileSync("package.json", "utf8"), /"prebuild": "[^"]*build-top-towns\.mjs/);
});

test("the site answers on televet.co and www only: no workers.dev or preview address", () => {
  const j = JSON.parse(readFileSync("wrangler.jsonc", "utf8").replace(/^\s*\/\/.*$/gm, "")) as { routes: { pattern: string; custom_domain: boolean }[]; workers_dev: boolean; preview_urls: boolean };
  assert.deepEqual(j.routes, [{ pattern: "televet.co", custom_domain: true }, { pattern: "www.televet.co", custom_domain: true }]);
  assert.equal(j.workers_dev, false); assert.equal(j.preview_urls, false);
});
