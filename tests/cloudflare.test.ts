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
  assert.deepEqual(j.vars, { APP_URL: "https://televet.co" }, "the only setting written in the public repository is the public address of the site: keys and every other setting go in the dashboard");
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

test("blog index: articles are plain links, like every other link of the site (no preload while scrolling, one request per click)", () => {
  // A Next <Link> asks for the article's data first. Preloaded, that was dozens of requests per visit; and once
  // articles are served as files (scripts/static-pages.ts) the answer to that request is the whole page, loaded twice.
  const src = readFileSync("src/app/[lang]/[country]/blog/page.tsx", "utf8");
  assert.doesNotMatch(src, /next\/link|<Link\b/);
  assert.match(src, /<a href=\{`\/\$\{lang\}\/\$\{country\}\/blog\/\$\{encodeURIComponent\(p\.slug\)\}`\}>/);
});

test("blog addresses: letters, digits and hyphens only, so the address a browser sends is the one the file is served at", async () => {
  const { blogLanguages, listPosts } = await import("../src/lib/blog");
  for (const lang of blogLanguages()) for (const p of listPosts(lang)) {
    assert.match(p.slug, /^[\p{L}\p{N}-]+$/u, `${lang}/${p.slug}`);
    assert.equal(p.slug.normalize("NFC"), p.slug, `${lang}/${p.slug}: accents written in one form only`);
  }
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

// "Pagine pronte", stage 1 (27/12/2026): the pages built ahead can be served as plain files, without running the
// site's code (scripts/static-pages.ts). Adriana: "una soluzione tipo Wix dove non pagavo per i robot".
import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileFor, run } from "../scripts/static-pages";

test("pages built ahead as files: only public reading pages; never an unlisted country, a 404 or a redirect", () => {
  assert.equal(fileFor("fr/fr/pricing"), "fr/fr/pricing.html");
  assert.equal(fileFor("es/pe/blog"), "es/pe/blog.html");
  assert.equal(fileFor("es/pe/contact"), "es/pe/contact.html");
  assert.equal(fileFor("fr/be/faq"), "fr/be/faq.html");
  assert.equal(fileFor("pl/pl/blog/dlaczego-mój-pies-kaszle"), "pl/pl/blog/dlaczego-mój-pies-kaszle.html", "accented addresses keep their letters");
  assert.equal(fileFor("it/it/legal/privacy"), "it/it/legal/privacy.html");
  for (const stays of ["admin", "admin/crm", "enter", "auth/reset", "m/ocr", "_not-found", "fr/fr", "fr/fr/recherche", "fr/fr/veterinaire/x", "fr/fr/annuaire/paris", "fr/fr/blog/a/b", "fr/fr/legal", "FR/fr/pricing", "fra/fr/pricing"])
    assert.equal(fileFor(stays), null, `${stays} stays with the site's code`);
  assert.equal(fileFor("fr/mg/pricing"), null, "Madagascar is not put forward: its noindex header comes from the code");
  assert.equal(fileFor("en/bm/blog/x"), null, "Bermuda neither");
  assert.equal(fileFor("fr/fr/blog/x", 404), null, "a page built as not found would answer 200 as a file");
  assert.equal(fileFor("fr/fr/blog/x", 308), null, "a redirect neither");
});

test("pages built ahead as files: copied when the switch is on, taken away when it is off, never over a file of the site", () => {
  const here = process.cwd(), dir = mkdtempSync(join(tmpdir(), "televet-static-"));
  const page = (route: string, status?: number) => {
    mkdirSync(join(dir, ".next/server/app", route, ".."), { recursive: true });
    writeFileSync(join(dir, ".next/server/app", `${route}.html`), `<!DOCTYPE html><html><body>${route}</body></html>`);
    writeFileSync(join(dir, ".next/server/app", `${route}.meta`), JSON.stringify(status ? { status } : { headers: {} }));
  };
  try {
    for (const r of ["fr/fr/pricing", "fr/fr/blog", "fr/fr/blog/un-article", "it/it/legal/privacy", "fr/mg/pricing", "admin"]) page(r);
    page("fr/fr/blog/disparu", 404);
    mkdirSync(join(dir, ".next/server/app/fr/fr/blog/coupé", ".."), { recursive: true });
    writeFileSync(join(dir, ".next/server/app/fr/fr/blog/coupé.html"), "<!DOCTYPE html><html><body>half a pa"); // a page cut short is not copied
    mkdirSync(join(dir, ".open-next/assets/it/it/legal"), { recursive: true });
    writeFileSync(join(dir, ".open-next/assets/it/it/legal/privacy.html"), "a file of the site");
    writeFileSync(join(dir, ".open-next/assets/logo.svg"), "<svg/>");
    process.chdir(dir);
    const quiet = console.log; console.log = () => {};
    try {
      assert.deepEqual(run({ STATIC_PAGES: "0" }), { copied: 0, kept: 0, removed: 0, on: false });
      assert.equal(existsSync(".open-next/assets/fr"), false, "off: nothing is copied");
      const r = run({ STATIC_PAGES: "1" });
      assert.equal(r.copied, 3, "pricing, the blog list and the article");
      assert.equal(r.kept, 5, "the unlisted country, admin, the 404, the page cut short and the address already taken");
      for (const f of ["fr/fr/pricing.html", "fr/fr/blog.html", "fr/fr/blog/un-article.html"]) assert.equal(statSync(join(".open-next/assets", f)).size > 0, true, f);
      for (const f of ["fr/mg/pricing.html", "admin.html", "fr/fr/blog/disparu.html", "fr/fr/blog/coupé.html"]) assert.equal(existsSync(join(".open-next/assets", f)), false, f);
      assert.equal(readFileSync(".open-next/assets/it/it/legal/privacy.html", "utf8"), "a file of the site", "never written over");
      assert.equal(run({ STATIC_PAGES: "1" }).copied, 3, "a second run gives the same result");
      const off = run({ STATIC_PAGES: "0" });
      assert.equal(off.removed, 3);
      assert.equal(existsSync(".open-next/assets/fr/fr/pricing.html"), false, "off again: the copies are taken away");
      assert.equal(readFileSync(".open-next/assets/it/it/legal/privacy.html", "utf8"), "a file of the site");
      assert.equal(existsSync(".open-next/assets/logo.svg"), true, "nothing else is touched");
    } finally { console.log = quiet; }
  } finally { process.chdir(here); rmSync(dir, { recursive: true, force: true }); }
});

test("pages built ahead as files: wrangler runs the script before each upload, and the rest of the setup allows it", () => {
  const w = readFileSync("wrangler.jsonc", "utf8");
  assert.match(w, /"build":\s*\{\s*"command":\s*"npx tsx scripts\/static-pages\.ts \|\| echo /, "and a script that cannot run never stops a publication");
  assert.doesNotMatch(w.replace(/^\s*\/\/.*$/gm, ""), /run_worker_first|html_handling|not_found_handling/, "the default handling of files is the one OpenNext accepts and the one the script relies on");
  // Their addresses must be free: nothing in public/ may be named like a language.
  for (const name of readdirSync("public")) assert.doesNotMatch(name, /^[a-z]{2}$/, `public/${name} would sit where the pages of a language go`);
  // A file cannot receive a form or read the request: none of these pages may post to its own address or depend on the visitor.
  for (const kind of ["pricing", "contact", "faq", "blog", "legal"]) for (const f of readdirSync(`src/app/[lang]/[country]/${kind}`, { recursive: true }) as string[]) {
    const path = join(`src/app/[lang]/[country]/${kind}`, f);
    if (!/\.tsx?$/.test(path)) continue;
    const src = readFileSync(path, "utf8");
    assert.doesNotMatch(src, /["']use server["']/, `${path}: a server action posts to the page's own address`);
    if (/page\.tsx$/.test(path)) assert.doesNotMatch(src, /\bsearchParams\b|\bcookies\(\)|\bheaders\(\)/, `${path}: built ahead means the same page for everyone`);
  }
});

test("kept, shared: a new server instance takes the result another one left in the data centre's cache, and an expired result is served at once", async () => {
  forgetKept();
  const store = new Map<string, string>(), g = globalThis as unknown as { caches?: unknown };
  g.caches = { default: { match: async (r: Request) => (store.has(r.url) ? new Response(store.get(r.url)) : undefined), put: async (r: Request, x: Response) => { store.set(r.url, await x.text()); } } };
  try {
    let clock = 0, n = 0; const read = async () => ++n, o = { now: () => clock, staleMs: 10_000, shared: true };
    assert.equal(await kept("s", 1000, read, o), 1);
    forgetKept();                                         // a second instance: nothing in memory
    assert.equal(await kept("s", 1000, read, o), 1);
    assert.equal(n, 1, "the database was not read again");
    clock = 5000; forgetKept();                           // expired but still usable: served, never an error
    assert.equal(await kept("s", 1000, async () => { throw new Error("database down"); }, o), 1);
  } finally { delete g.caches; forgetKept(); }
});
