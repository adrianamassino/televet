import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { forgetKept, kept } from "../src/lib/kept";
import { readTimeoutFetch } from "../src/lib/supabase";
import { middleware } from "../src/middleware";
import { fromRows, listedTowns, toRows, withMainTowns } from "../src/lib/geo/place";
import { build, files, shrunk, write } from "../scripts/build-directory";
import { builtCountries, builtDirectory, indexDirectory, pack, unpack, withClaims } from "../src/lib/directory-built";
import { buildLlms } from "../src/lib/llms";
import { CRAWL_MAX_PAGES, CRAWL_WINDOW_MS, crawlerName, forgetCrawlers, overCrawlBudget } from "../src/lib/crawl-budget";

// 27/12/2026: a crawler asked for the search page 36,000 times in an hour. Each request read the database about
// fifty times, the database went down, and every page with live data hung. What keeps that from happening again.

test("a wave of requests costs one read: the last result is served while one request reads the new one", async () => {
  forgetKept();
  let clock = 0, reads = 0, release: (v: string) => void = () => {};
  const slow = () => { reads++; return new Promise<string>((r) => { release = r; }); };
  const fast = async () => `v${++reads}`;
  const o = { now: () => clock, staleMs: 600_000 };
  assert.equal(await kept("k", 60_000, fast, o), "v1");
  clock = 61_000;                                                     // the result has expired
  const refreshing = kept("k", 60_000, slow, o);                      // one request starts reading again…
  for (let i = 0; i < 50; i++) assert.equal(await kept("k", 60_000, slow, o), "v1");   // …fifty others get the last result at once
  assert.equal(reads, 2, "only one of them reads the database");
  release("v2");
  assert.equal(await refreshing, "v2");
  assert.equal(await kept("k", 60_000, fast, o), "v2");
});

test("a database that does not answer: pages keep showing the last known data for a while, then say so", async () => {
  forgetKept();
  let clock = 0, tries = 0;
  const down = async () => { tries++; throw new Error("database down"); };
  const o = { now: () => clock, staleMs: 600_000 };
  assert.equal(await kept("k", 60_000, async () => "last known", o), "last known");
  clock = 61_000;
  assert.equal(await kept("k", 60_000, down, o), "last known", "the read failed: the last result is served instead of an error");
  assert.equal(await kept("k", 60_000, down, o), "last known");
  assert.equal(tries, 1, "and the database is left alone for half a minute");
  clock = 61_000 + 31_000;
  assert.equal(await kept("k", 60_000, down, o), "last known");
  assert.equal(tries, 2);
  clock = 60_000 + 600_000 + 40_000;                                  // past the time the last result may be shown
  await assert.rejects(kept("k", 60_000, down, o), /database down/);
  // without staleMs nothing changes: a failure is an error, as before
  forgetKept();
  await assert.rejects(kept("plain", 1000, down, () => clock), /database down/);
});

test("reads give up after ten seconds; writes are never cut short", async () => {
  const seen: { method: string; signal: boolean }[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = (async (_input: unknown, init?: RequestInit) => { seen.push({ method: init?.method ?? "GET", signal: !!init?.signal }); return new Response("{}"); }) as typeof fetch;
  try {
    await readTimeoutFetch("https://db.example/rest/v1/practices");
    await readTimeoutFetch("https://db.example/rest/v1/practices", { method: "GET" });
    await readTimeoutFetch("https://db.example/rest/v1/bookings", { method: "POST", body: "{}" });
    await readTimeoutFetch("https://db.example/rest/v1/bookings", { method: "PATCH", body: "{}" });
  } finally { globalThis.fetch = real; }
  assert.deepEqual(seen, [{ method: "GET", signal: true }, { method: "GET", signal: true }, { method: "POST", signal: false }, { method: "PATCH", signal: false }]);
});

test("lists of vets are not recomputed on every request", () => {
  assert.match(readFileSync("src/app/[lang]/[country]/recherche/page.tsx", "utf8"), /kept\(`search:practices:\$\{cc\}`, 60_000,[\s\S]{0,700}staleMs/);
  assert.match(readFileSync("src/lib/slot-preview.ts", "utf8"), /kept\(`slot-preview:[\s\S]{0,200}staleMs/);
  assert.match(readFileSync("src/lib/next-slot.ts", "utf8"), /kept\(`next-slot:[\s\S]{0,200}staleMs/);
  assert.match(readFileSync("src/lib/client-price.ts", "utf8"), /kept\(`country-rule:/);
  assert.match(readFileSync("src/app/[lang]/[country]/page.tsx", "utf8"), /kept\(`home:vets:\$\{cc\}`/);
  // "the database did not answer" is never kept as "no free time"
  for (const f of ["src/lib/slot-preview.ts", "src/lib/next-slot.ts"]) assert.match(readFileSync(f, "utf8"), /if \(error\) throw new Error\(error\.message\)/, f);
});

test("one address per page: upper-case language or country is sent to the lower-case address for good", () => {
  const go = (path: string) => middleware(new NextRequest(`https://televet.co${path}`));
  const to = (path: string) => { const r = go(path); return r.status === 308 ? new URL(r.headers.get("location")!).pathname + new URL(r.headers.get("location")!).search : `pass ${r.status}`; };
  assert.equal(to("/fr/FR/recherche"), "/fr/fr/recherche");
  assert.equal(to("/de/CH/recherche?type=video"), "/de/ch/recherche?type=video");
  assert.equal(to("/EN/fr/annuaire/vannes/clinique-00014"), "/en/fr/annuaire/vannes/clinique-00014");
  assert.equal(to("/fr/FR"), "/fr/fr");
  for (const ok of ["/fr/fr/recherche", "/pl/pl", "/fr/fr/blog/à-quelle-fréquence", "/", "/m/pay", "/admin", "/enter", "/privacy"]) assert.equal(to(ok), "pass 200", ok);
  // the list of articles announces its translations in lower case (it was the source of the upper-case addresses)
  assert.match(readFileSync("src/app/[lang]/[country]/blog/page.tsx", "utf8"), /path: \(l, c\) => `\/\$\{l\}\/\$\{c\.toLowerCase\(\)\}\/blog`/);
  for (const f of ["src/app/[lang]/[country]/recherche/page.tsx", "src/app/[lang]/[country]/pricing/page.tsx"]) assert.doesNotMatch(readFileSync(f, "utf8"), /path: \(l, [ck]\) => `\/\$\{l\}\/\$\{[ck]\}\//, f);
});

// 27/12/2026, evening: a crawler for an AI search index loaded 300 to 450 pages a minute. It is not blocked: above its
// budget it is told to come back later, which its documentation says it obeys.
const SHAP = "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ShapBot/0.1.0";

test("a crawler in a hurry is asked to slow down, and gets its pages again in the next window", () => {
  forgetCrawlers();
  for (let i = 0; i < CRAWL_MAX_PAGES; i++) assert.equal(overCrawlBudget(SHAP, 1000 + i), false, `page ${i + 1} is served`);
  assert.equal(overCrawlBudget(SHAP, 2000), true, "the next one is refused");
  assert.equal(overCrawlBudget("Mozilla/5.0 (compatible; Amazonbot/0.1; +https://developer.amazon.com/support/amazonbot)", 2000), false, "another crawler has its own budget");
  assert.equal(overCrawlBudget(SHAP, 1000 + CRAWL_WINDOW_MS), false, "a new window starts");
});

test("people, search engines, link previews and AI assistants are never slowed", () => {
  forgetCrawlers();
  const free = [
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Linux; Android 11; CUBOT KINGKONG 5 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36",
    "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +claude-user@anthropic.com)",
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot",
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)",
    "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
    "WhatsApp/2.23.20.0", "", null,
  ];
  for (const ua of free) { assert.equal(crawlerName(ua), null, String(ua)); for (let i = 0; i < 40; i++) assert.equal(overCrawlBudget(ua, 5000), false, String(ua)); }
  for (const [ua, name] of [[SHAP, "shapbot"], ["meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)", "meta-externalagent"], ["Mozilla/5.0 (compatible; Epochal-Search/1.0)", "epochal-search"], ["Mozilla/5.0 (compatible; GPTBot/1.2; +https://openai.com/gptbot)", "gptbot"], ["LinkupBot/1.0 (LinkupBot for web indexing; https://linkup.so/bot; bot@linkup.so)", "linkupbot"], ["Mozilla/5.0 (compatible; Bytespider; spider-feedback@bytedance.com)", "bytespider"]] as const) assert.equal(crawlerName(ua), name);
});

test("the site answers a crawler over its budget with 429 and Retry-After, before any page is built", () => {
  forgetCrawlers();
  const go = (ua: string) => middleware(new NextRequest("https://televet.co/fr/fr/annuaire/lyon", { headers: { "user-agent": ua } }));
  for (let i = 0; i < CRAWL_MAX_PAGES; i++) assert.notEqual(go(SHAP).status, 429);
  const refused = go(SHAP);
  assert.equal(refused.status, 429);
  assert.equal(refused.headers.get("retry-after"), "60");
  assert.notEqual(go("Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1").status, 429, "a person is served meanwhile");
  forgetCrawlers();
});

test("pages that crawlers walk by the thousand read the database through the timed memo, and dead links are not written", () => {
  const src = (f: string) => readFileSync(f, "utf8");
  const town = src("src/app/[lang]/[country]/[service]/[city]/page.tsx");
  assert.match(town, /practicesOffering\(cc, svc\)/, "a town page takes the practices from the shared one-minute list");
  assert.doesNotMatch(town, /from\("practices"\)/, "and never reads the whole table itself");
  const listing = src("src/app/[lang]/[country]/annuaire/[city]/[listing]/page.tsx");
  assert.match(listing, /kept\(`dir:listing:/, "a clinic of the directory is read once, not on every request");
  assert.match(listing, /d\.townPages\.home &&/, "the link to a town page is written only where that page exists");
  assert.match(src("src/app/[lang]/[country]/annuaire/[city]/page.tsx"), /kept\(`dir:town:/);
  assert.doesNotMatch(src("src/app/[lang]/[country]/[service]/page.tsx"), /directory_listings\(count\)/, "the service page no longer counts the clinics of every town on each request");
});

test("robots.txt: booking pages are closed, crawlers are asked for a pause, and no AI crawler is shut out", async () => {
  const { robotsFor } = await import("../src/app/robots");
  const rules = robotsFor("televet.co").rules as { userAgent: string; allow?: string; disallow: string[]; crawlDelay?: number }[];
  assert.equal(rules.length, 1, "one group for every crawler: none is singled out");
  const all = rules[0];
  assert.equal(all.userAgent, "*"); assert.equal(all.allow, "/");
  assert.ok(all.disallow.includes("/*/reserver/")); assert.ok(all.disallow.includes("/dir-data/"));
  assert.equal(all.crawlDelay, 2);
});

test("a browser asking for /favicon.ico gets a file, not a page built by the server", () => {
  const b = readFileSync("public/favicon.ico");
  assert.ok(b.length > 500 && b[0] === 0 && b[1] === 0 && b[2] === 1 && b[3] === 0, "an .ico file");
});

// 27/12/2026, 18:55: the search page took 25 seconds for a person while crawlers kept the database busy, because the
// next free time of each practice cost about 25 reads, one after the other.
test("lists of vets read a vet's agenda once, whatever the number of services", () => {
  const src = (f: string) => readFileSync(f, "utf8");
  for (const f of ["src/lib/slot-preview.ts", "src/lib/next-slot.ts"]) {
    const code = src(f);
    assert.match(code, /const agendaOf = agendaReader\(from, to\);/, `${f} takes the agenda from the shared read, one reader per computation`);
    assert.match(code, /await Promise\.all\(\(svcs \?\? \[\]\)\.map/, `${f} works the services out together`);
    assert.doesNotMatch(code, /busyFor\(|from\("opening_rules"\)|from\("practitioners"\)/, `${f} no longer reads the agenda once per service`);
  }
  const agenda = src("src/lib/agenda-reads.ts");
  // On Cloudflare Workers a request must never wait for a promise started by another request: if the first visitor
  // leaves, its unfinished work is abandoned and the second waits for ever. Nothing pending is kept in the module.
  assert.doesNotMatch(agenda.replace(/\/\*[\s\S]*?\*\//g, ""), /^const \w+ = new Map<string, Promise/m, "no pending read is kept between requests");
  assert.match(agenda, /const mine = new Map<string, Promise<Agenda>>\(\);/, "the services of one practice share the read inside one computation");
  assert.match(agenda, /if \(rules\.error\) throw/, "a database that does not answer is not taken for a vet without opening hours");
  for (const f of ["src/app/api/availability/route.ts", "src/app/api/bookings/route.ts"]) assert.doesNotMatch(src(f), /agenda-reads/, `${f}: booking reads the agenda afresh`);
});

/** A few clinics as the build reads them from the directory. */
function SAMPLE() {
  let n = 0;
  const clinic = (country: string, city: string | null, lat: number | null, lng: number | null, name = `Clinique ${n + 1}`, status = "unclaimed") =>
    ({ country, id: `id-${++n}`, name, address: "1 rue de la Paix", postal_code: country === "FR" ? "75002" : "20121", city, lat, lng, status, slug: `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${n}`, practice_id: null, source: "sirene", last_checked_at: "2026-12-01", updated_at: "2026-12-01T10:00:00Z" });
  return [clinic("FR", "Paris", 48.8566, 2.3522, "Zoe Vet"), clinic("FR", "Paris", 48.8566, 2.3522, "Animalis"), clinic("FR", "Paris", null, null), clinic("FR", "Lyon", 45.764, 4.8357),
    clinic("IT", "Milano", 45.4642, 9.19), clinic("FR", null, 1, 1)];
}

// The lists of towns of the directory used to be worked out from the whole directory by every new server instance.
test("towns of the directory: written at build time with the code that places clinics, and never shrunk by a partial read", () => {
  const rows = SAMPLE();
  const built = build(rows);
  assert.deepEqual(Object.keys(built), ["FR", "IT"]);
  assert.deepEqual(built.FR.map((r) => [r[0], r[2]]), [["paris", 3], ["lyon", 1]], "biggest first, a clinic without coordinates still counts");
  assert.ok(built.FR[0][3] && built.FR[1][3] && built.FR[0][3] !== built.FR[1][3], "each town gets its own area from the coordinates");
  // what the running site shows from the file is what it would have worked out from the directory itself
  const live = withMainTowns("FR", listedTowns("FR", rows.filter((r) => r.country === "FR")));
  const fromFile = withMainTowns("FR", fromRows(JSON.parse(write(built)).FR));
  const key = (t: { slug: string; n: number; region: string | null }) => `${t.slug}|${t.n}|${t.region}`;
  assert.deepEqual(fromFile.map(key).sort(), live.map(key).sort());
  assert.ok(live.some((t) => t.n === 0), "the main towns of areas without a clinic are added");
  assert.deepEqual(toRows(live).length, 2, "only towns with clinics are written");
  assert.deepEqual(shrunk({ FR: built.FR, IT: built.IT }, { FR: built.FR.slice(0, 1), IT: built.IT }), ["FR"], "a read that lost half the towns of a country is refused");
  assert.deepEqual(shrunk({}, built), [], "a first list is accepted");
  const script = readFileSync("scripts/build-directory.ts", "utf8");
  assert.match(script, /NEXT_PUBLIC_SUPABASE_ANON_KEY/); assert.doesNotMatch(script, /SERVICE_ROLE/, "the build reads public data with the public key only");
  assert.match(readFileSync("package.json", "utf8"), /build-directory\.ts \|\| echo/, "a failure of this step never stops the site from being built");
  assert.match(readFileSync("src/lib/regions.ts", "utf8"), /if \(built\?\.length\)/, "the running site takes the built list first");
});

// 27/12/2026: the pages of the directory were 95% of the database traffic. They now answer from a file written at
// build time, loaded once per server instance.
test("the directory written at build time: one file per country, read back exactly, found by town and by address", () => {
  const rows = SAMPLE(), by = files(rows);
  assert.deepEqual(Object.keys(by).sort(), ["FR", "IT"]);
  assert.deepEqual(by.FR.map((l) => l.name).slice(0, 2), ["Animalis", "Clinique 3"], "by name");
  const file = pack(by.FR), back = unpack(JSON.parse(JSON.stringify(file)));
  assert.deepEqual(back, by.FR.map(({ id, name, address, postal_code, city, lat, lng, status, slug, practice_id, source, last_checked_at, updated_at }) => ({ id, name, address, postal_code, city, lat, lng, status, slug, practice_id, source, last_checked_at, updated_at })), "what is read back is what was written, and nothing else (no country column per row)");
  assert.ok(JSON.stringify(file).length < JSON.stringify(by.FR).length * 0.75, "the file names its columns once, not on every row");
  const dir = indexDirectory(back);
  assert.equal(dir.byTown.get("paris")?.length, 3);
  assert.equal(dir.byTown.get("lyon")?.length, 1);
  assert.equal(dir.bySlug.get(by.FR[0].slug)?.name, "Animalis");
  assert.equal([...dir.byTown.keys()].includes(""), false, "a clinic without a town is on no town page");
  // a clinic that joined Televet after the build is shown as such, and the built rows are left as they were
  const joined = withClaims(dir.byTown.get("paris")!, new Map([[by.FR[0].slug, { practice_id: "p1", practice: { slug: "animalis", published: true } }]]));
  assert.equal(joined[0].status, "claimed");
  assert.equal(dir.byTown.get("paris")![0].status, "unclaimed");
  assert.equal(joined[1], dir.byTown.get("paris")![1], "untouched rows are not copied");
});

test("the directory pages read the built files first and the database only when there are none", async () => {
  assert.equal(await builtDirectory("FR"), null, "outside Cloudflare (tests, local development) nothing is built: the pages use the database");
  assert.equal(await builtCountries(), null);
  const src = (f: string) => readFileSync(f, "utf8");
  for (const f of ["src/app/[lang]/[country]/annuaire/[city]/page.tsx", "src/app/[lang]/[country]/annuaire/[city]/[listing]/page.tsx", "src/app/[lang]/[country]/annuaire/page.tsx", "src/app/[lang]/[country]/annuaire/departement/[code]/page.tsx", "src/lib/sitemap-data.ts"])
    assert.match(src(f), /await builtDirectory\(/, `${f} asks the built directory first`);
  // the files sit in a folder named at random at every build, known to the site's code only
  assert.match(src("scripts/build-directory.ts"), /const folder = randomBytes\(16\)\.toString\("hex"\);/);
  assert.match(src("src/lib/directory-built.ts"), /dir-data\/\$\{KEY\}\/\$\{name\}/);
  assert.deepEqual(JSON.parse(src("src/generated/dir-data.json")), { key: "" }, "the committed file names no folder: only a build does");
  assert.match(src("public/_headers"), /\/dir-data\/\*\n  X-Robots-Tag: noindex, nofollow/);
  assert.match(src(".gitignore"), /^public\/dir-data$/m, "written at build time, never committed");
  assert.match(src("scripts/build-directory.ts"), /fs\.rmSync\(DATA, \{ recursive: true, force: true \}\);\n  fs\.writeFileSync\(KEYFILE, '\{ "key": "" \}\\n'\);\n  if \(!url/, "files and folder name of an earlier build are removed before anything else: stale data is never served as today's");
});

// "Being found by AI assistants matters a great deal" (Adriana, 27/12/2026): llms.txt says in one short file what
// Televet is, where vets can be booked, what it costs and which page answers what.
test("llms.txt: real countries, real prices, the vets that take bookings, and nothing a vet would not sign", () => {
  const text = buildLlms({
    countries: ["FR", "IT", "DE", "ES"], directory: ["FR", "ES"], faqLangs: ["fr", "en", "it"], posts: { fr: 67, en: 5 },
    floors: { FR: { video: { cents: 2000, currency: "EUR" }, home: { cents: 8500, currency: "EUR" } }, IT: { video: { cents: 1500, currency: "EUR" } } },
    practices: [
      { name: "Dr Exemple", slug: "dr-exemple", country: "FR", city: "Paris", booking_enabled: true, services: [{ type: "video", active: true }, { type: "home", active: true }] },
      { name: "Clinique fermée", slug: "fermee", country: "FR", city: "Lyon", booking_enabled: false, services: [{ type: "clinic", active: true }] },
      { name: "Dott. Esempio", slug: "dott-esempio", country: "IT", city: "Milano", booking_enabled: null, services: [{ type: "video", active: true }] },
      { name: "Sin servicios", slug: "sin", country: "ES", city: "Madrid", booking_enabled: true, services: [{ type: "video", active: false }] },
    ],
  });
  assert.match(text, /^# Televet\n\n> Televet \(https:\/\/televet\.co\)/);
  assert.match(text, /in an emergency[^\n]*go straight to the nearest emergency veterinary clinic/i, "the rule for emergencies is in the summary");
  assert.match(text, /Vets can be booked today in: France \(1\), Italy \(1\)\./, "only practices that take bookings are counted");
  assert.match(text, /France: video consultation from 20[\s\u00a0\u202f]€, home visit from 85[\s\u00a0\u202f]€; Italy: video consultation from 15[\s\u00a0\u202f]€/, "the prices are the real lowest ones, per country");
  assert.match(text, /## France \(français\)\n\n- \[Televet France\]\(https:\/\/televet\.co\/fr\/fr\/\)/);
  assert.match(text, /## France \(English\)/); assert.match(text, /## Italy \(italiano\)/);
  assert.match(text, /\[Questions fréquentes\]\(https:\/\/televet\.co\/fr\/fr\/faq\)/);
  assert.match(text, /\[Tous les articles\]\(https:\/\/televet\.co\/fr\/fr\/blog\): 67 pet health guides/);
  assert.doesNotMatch(text, /it\/it\/blog/, "no link to a blog that has no article in that language");
  assert.doesNotMatch(text, /fr\/fr\/clinique-veterinaire\)|it\/it\/veterinario-a-domicilio\)/, "a kind of appointment no vet of the country takes bookings for is not listed");
  assert.match(text, /\[Veterinario online\]\(https:\/\/televet\.co\/it\/it\/veterinario-online\): video consultation with a vet, from 15/);
  assert.doesNotMatch(text, /\/it\/it\/annuaire/, "no link to a directory that does not exist");
  assert.match(text, /- \[Dr Exemple\]\(https:\/\/televet\.co\/fr\/fr\/veterinaire\/dr-exemple\): video consultation, home visit — Paris — France/);
  assert.doesNotMatch(text, /Clinique fermée|Sin servicios/, "a practice that takes no booking is not listed");
  assert.match(text, /## Other countries\n\nNo vet can be booked there yet\./);
  assert.match(text, /- \[Televet Germany\]\(https:\/\/televet\.co\/de\/de\/\): Deutsch, English — \[Für Tierärzte\]/);
  assert.match(text, /- \[Televet Spain\][^\n]*\[Directorio de clínicas\]\(https:\/\/televet\.co\/es\/es\/annuaire\)/);
  assert.doesNotMatch(text, /\{\?|\{video\}|\{home\}|undefined|null|NaN/, "no placeholder and no missing value");
  assert.doesNotMatch(text, /\bmg\b|\bdose|diagnos(e|is) online|prescri(be|ption)s? online/i, "no dose, and no promise of a diagnosis or a prescription online");
  assert.match(text, /does not include a diagnosis or a prescription/);
  // a country without prices says nothing about prices
  const bare = buildLlms({ countries: ["PL"], directory: [], faqLangs: [], posts: {}, floors: {}, practices: [{ name: "Gabinet", slug: "gabinet", country: "PL", city: null, booking_enabled: true, services: [{ type: "video", active: true }] }] });
  assert.doesNotMatch(bare, /Lowest prices|, from |consultation from |visit from /);
  assert.match(bare, /- \[Gabinet\]\(https:\/\/televet\.co\/pl\/pl\/veterinaire\/gabinet\): video consultation — Poland/);
});
