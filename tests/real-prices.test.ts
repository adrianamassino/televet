import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { renderPost } from "../src/lib/blog";
import { fillDeep, fillPrices, floorsFrom, hasPricePlaceholder, isOffered, priceFloors, priceText, type Floors } from "../src/lib/real-prices";

// Prices announced on the site follow what vets really offer on Televet, country by country (Adriana, 27/12/2026):
// nobody types an amount in a text, and where no vet offers a service the price is simply not said.

const svc = (type: string, price_cents: number, online_payment = true, active = true) => ({ type, active, price_cents, currency: "EUR", online_payment });
const FR: Floors = { video: { cents: 2000, currency: "EUR" }, home: { cents: 8500, currency: "EUR" } };

test("a price counts when a client can really book it", () => {
  assert.equal(isOffered(svc("video", 1000)), true);
  assert.equal(isOffered(svc("video", 0)), false, "0 € is a placeholder");
  assert.equal(isOffered(svc("video", 100)), false, "1 € is a placeholder");
  assert.equal(isOffered(svc("video", 1000, true, false)), false, "the service is switched off");
  assert.equal(isOffered(svc("video", 1100, false)), false, "a video consultation that is not paid on Televet has no price Televet can announce");
  assert.equal(isOffered(svc("home", 6500, false)), true, "a home visit can be paid on the spot");
  assert.equal(isOffered(svc("clinic", 4500, false)), true);
});

test("lowest price per country: what the client pays, fixed fee included, only from practices that can be booked and paid", () => {
  const practice = (country: string, services: ReturnType<typeof svc>[], more: Record<string, unknown> = {}) => ({ country, booking_enabled: true, commission_pct: null, commission_fixed_cents: 1000, stripe_status: "active", mp_status: null, services, ...more });
  const floors = floorsFrom([
    practice("FR", [svc("video", 1000), svc("video", 1100, false), svc("video", 0, false), svc("video", 3000)]),       // 10 € + 10 € fee = 20 €; the 11 € one is not paid online
    practice("FR", [svc("home", 6500), svc("home", 8500)], { commission_fixed_cents: 2000 }),                           // 65 € + 20 € = 85 €
    practice("FR", [svc("video", 500)], { booking_enabled: false }),                                                   // bookings closed: not counted
    practice("FR", [svc("video", 600)], { stripe_status: "none" }),                                                    // cannot be paid online: not counted
    practice("FR", [svc("clinic", 1200, false)]),                                                                      // clinic acts are not announced
    practice("IT", [svc("video", 1000), svc("home", 0, false)], { commission_fixed_cents: 500 }),                      // 15 €; the home visit at 0 € is a placeholder
    practice("PL", [svc("video", 2000)]),
    practice("ES", [svc("video", 0)]),                                                                                 // nothing real: the country is absent
  ], [{ code: "FR", default_commission_pct: 0, default_commission_fixed_cents: null }]);
  assert.deepEqual(floors, {
    FR: { video: { cents: 2000, currency: "EUR" }, home: { cents: 8500, currency: "EUR" } },
    IT: { video: { cents: 1500, currency: "EUR" } },
    PL: { video: { cents: 3000, currency: "EUR" } },
  });
  assert.deepEqual(Object.keys(floors), ["FR", "IT", "PL"], "countries in a fixed order, so the published file only changes when a price does");
});

test("lowest price: a percentage commission comes out of the vet's price, and the country rule applies when the practice has none", () => {
  const p = { country: "FR", booking_enabled: true, stripe_status: "active", services: [svc("video", 2500)] };
  assert.deepEqual(floorsFrom([{ ...p, commission_pct: 15, commission_fixed_cents: null }]).FR.video, { cents: 2500, currency: "EUR" });
  assert.deepEqual(floorsFrom([{ ...p, commission_pct: null, commission_fixed_cents: null }], [{ code: "FR", default_commission_fixed_cents: 700 }]).FR.video, { cents: 3200, currency: "EUR" });
});

test("lowest price: amounts in two currencies are never compared (the currency most services use is kept)", () => {
  const zl = (c: number) => ({ ...svc("video", c), currency: "PLN" });
  const f = floorsFrom([{ country: "PL", stripe_status: "active", commission_fixed_cents: 0, services: [zl(9000), zl(12000), svc("video", 2000)] }]);
  assert.deepEqual(f.PL.video, { cents: 9000, currency: "PLN" });
});

test("a text shows the real price of the country, and nothing where there is none", () => {
  const t = "Téléconseil{? — dès {video}?} →";
  assert.match(fillPrices(t, FR, "fr-FR"), /^Téléconseil — dès 20\s€ →$/u);
  assert.equal(fillPrices(t, {}, "fr-BE"), "Téléconseil →");
  assert.equal(fillPrices(t, null, "fr"), "Téléconseil →");
  assert.equal(fillPrices(t, { home: FR.home }, "fr-FR"), "Téléconseil →", "a home-visit price says nothing about video");
  // the text after || replaces the price when there is none
  const card = "{?À partir de {home}||Fixé par le vétérinaire?}";
  assert.match(fillPrices(card, FR, "fr-FR"), /^À partir de 85\s€$/u);
  assert.equal(fillPrices(card, {}, "fr-FR"), "Fixé par le vétérinaire");
  // a part with two prices needs both
  assert.equal(fillPrices("A{? {video} et {home}?}.", { video: FR.video }, "fr-FR"), "A.");
  // a whole Markdown link can be optional
  assert.equal(fillPrices("[**Téléconseil**](/x){? [_— dès {video}_](/x)?}", {}, "fr-FR"), "[**Téléconseil**](/x)");
  // a brace never reaches a reader, even from a placeholder left outside {? ?}
  assert.equal(fillPrices("dès {video}", {}, "fr-FR").includes("{"), false);
  assert.equal(fillPrices("Sans prix", FR, "fr-FR"), "Sans prix");
});

test("amounts are written the way each country writes them, and never rounded", () => {
  assert.match(priceText({ cents: 2000, currency: "EUR" }, "fr-FR"), /^20\s€$/u);
  assert.equal(priceText({ cents: 2000, currency: "EUR" }, "en-GB"), "€20");
  assert.match(priceText({ cents: 1500, currency: "EUR" }, "it-IT"), /^15\s€$/u);
  assert.match(priceText({ cents: 1550, currency: "EUR" }, "fr-FR"), /^15,50\s€$/u, "15,50 € is not announced as 16 € nor as 15 €");
  assert.match(priceText({ cents: 9000, currency: "PLN" }, "pl-PL"), /^90\szł$/u);
  assert.match(priceText({ cents: 15000, currency: "CLP" }, "es-CL"), /15\.000/, "currencies without cents are not divided by 100");
});

test("copy objects are filled as a whole (cards, questions and answers)", () => {
  const copy = { title: "Tarifs", cards: [{ n: "Téléconseil", p: "{?À partir de {video}||Fixé par le vétérinaire?}", pts: ["a", "b{? ({home})?}"] }], n: 3 };
  const out = fillDeep(copy, FR, "fr-FR");
  assert.match(out.cards[0].p, /^À partir de 20\s€$/u);
  assert.match(out.cards[0].pts[1], /^b \(85\s€\)$/u);
  assert.equal(out.n, 3);
  assert.equal(fillDeep(copy, null, "fr").cards[0].p, "Fixé par le vétérinaire");
  assert.equal(copy.cards[0].p.includes("{video}"), true, "the copy itself is not modified");
});

test("when the agendas cannot be read, a page uses the last prices published with the site rather than none", async () => {
  // no database is configured while tests run: the read fails, the committed file answers
  const last = JSON.parse(readFileSync("src/generated/price-floors.json", "utf8")) as Record<string, Floors>;
  for (const cc of Object.keys(last)) assert.deepEqual(await priceFloors(cc.toLowerCase()), last[cc], cc);
  assert.deepEqual(await priceFloors("zz"), {});
  // the address the hourly job reads must answer "unknown" (503), never the fallback nor an empty list
  const route = readFileSync("src/app/api/price-floors/route.ts", "utf8");
  assert.match(route, /await liveFloors\(\)/);
  assert.match(route, /status: 503/);
  assert.doesNotMatch(route, /priceFloors\(/);
});

// ---- no amount typed by hand -------------------------------------------------------------------------------------

const AMOUNT = /[0-9][\u00A0\u202F ]?(?:€|euros?\b|EUR\b|zł|PLN\b|£)|(?:€|£|R\$)[\u00A0 ]?[0-9]/;
const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = path.join(dir, f); return statSync(p).isDirectory() ? walk(p) : [p]; });

test("no price is typed by hand in the site's texts: they carry {video} / {home}", () => {
  const skip = (f: string) => /[\\/](admin|generated)[\\/]|components[\\/]admin|real-prices\.ts$/.test(f);
  const files = [...walk("src/app"), ...walk("src/lib"), ...walk("src/components"), ...walk("content/faq"), ...(existsSync("content/chat") ? walk("content/chat") : [])]
    .filter((f) => /\.(tsx?|json)$/.test(f) && !skip(f));
  const hits = files.flatMap((f) => readFileSync(f, "utf8").split("\n").map((l, i) => (AMOUNT.test(l) ? `${f}:${i + 1}` : "")).filter(Boolean));
  assert.deepEqual(hits, [], "write {?… {video}?} or {?… {home}?} instead of an amount (see src/lib/real-prices.ts)");
});

// Old articles keep a few market figures that are not Televet's prices (what a clinic or a medicine costs in general).
// Lines allowed to hold an amount, per article; every other line of every article must use the placeholders.
const MARKET_FIGURES: Record<string, number> = {
  "fr/consultation-vétérinaires-à-domicile-urgences-tout-savoir.md": 6,
  "fr/mon-chien-convulse-premiers-gestes-d-urgence-le-guide-complet.md": 4,
  "fr/à-quelle-fréquence-faut-il-vermifuger-un-chat.md": 1,
  "fr/à-quelle-fréquence-faut-il-vermifuger-un-chien-guide-complet.md": 1,
  "fr/quels-vaccins-sont-nécessaires-pour-un-chat-le-guide-complet.md": 1,
};

test("no Televet price is typed by hand in an article", () => {
  const root = path.join("content", "blog");
  for (const f of walk(root).filter((x) => x.endsWith(".md"))) {
    const key = path.relative(root, f).split(path.sep).join("/").normalize("NFC");
    const lines = readFileSync(f, "utf8").split("\n").filter((l) => AMOUNT.test(l));
    const allowed = Object.entries(MARKET_FIGURES).find(([k]) => k.normalize("NFC") === key)?.[1] ?? 0;
    assert.ok(lines.length <= allowed, `${key}: ${lines.length} line(s) with an amount (allowed ${allowed}). A Televet price is written {?… dès {video}?} or {?… dès {home}?}: ${lines.slice(0, 2).join(" | ").slice(0, 200)}`);
  }
});

test("price placeholders are well formed everywhere, and an article reads well with and without prices", () => {
  const empty = (html: string) => (html.match(/<a\b[^>]*>\s*<\/a>|<(strong|em)>\s*<\/\1>/g) ?? []).length;
  const texts: [string, string][] = [
    ...walk(path.join("content", "blog")).filter((x) => x.endsWith(".md")).map((f): [string, string] => [f, readFileSync(f, "utf8")]),
    ...["src/lib/site-copy.ts", "src/app/[lang]/[country]/[service]/guide-fr.ts", ...walk(path.join("content", "faq"))].map((f): [string, string] => [f, readFileSync(f, "utf8")]),
  ];
  let withPrices = 0;
  for (const [f, text] of texts) {
    if (!hasPricePlaceholder(text)) continue;
    withPrices++;
    assert.equal((text.match(/\{\?/g) ?? []).length, (text.match(/\?\}/g) ?? []).length, `${f}: every {? needs its ?}`);
    const outside = text.replace(/\{\?[\s\S]*?\?\}/g, "");
    assert.doesNotMatch(outside, /\{(video|home)\}|\{\?|\?\}/, `${f}: a price placeholder must sit inside {? … ?}, so the whole phrase goes when there is no price`);
    for (const m of text.matchAll(/\{\?([\s\S]*?)\?\}/g)) {
      assert.match(m[1].split("||")[0], /\{(video|home)\}/, `${f}: {?${m[1]}?} holds no price`);
      assert.doesNotMatch(m[1], /\n/, `${f}: a price part stays on one line`);
    }
    for (const floors of [FR, {}]) assert.doesNotMatch(fillPrices(text, floors, "fr-FR"), /\{\?|\?\}|\{(video|home)\}/, f);
    if (!f.endsWith(".md")) continue;
    const body = text.replace(/^---\n[\s\S]*?\n---\n/, "");
    assert.equal(hasPricePlaceholder(text.slice(0, text.length - body.length)), false, `${f}: no price in the title or description of an article`);
    const full = renderPost(body, "fr", { floors: FR, locale: "fr-FR" }), bare = renderPost(body, "fr");
    assert.ok(empty(bare) <= empty(full), `${f}: without prices, a link or a bold text is left empty`);
    assert.doesNotMatch(bare, /[0-9]\s?€[^<]{0,40}(Televet|[Tt]éléconseil)/, `${f}: a Televet amount is still typed by hand`);
    assert.doesNotMatch(bare, /—\s*(—|→\s*—)|\(\s*\)|:\s*[.,]/, `${f}: leftover punctuation where a price was`);
  }
  assert.ok(withPrices >= 20, "the French articles, the pricing cards, the guide and the FAQ carry placeholders");
});

// ---- keeping the pages built ahead up to date --------------------------------------------------------------------

test("the published list of lowest prices only accepts real prices, and never empties itself", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "floors-")), script = path.resolve("scripts/price-floors.mjs");
  mkdirSync(path.join(dir, "src", "generated"), { recursive: true });
  const run = (json: string) => spawnSync(process.execPath, [script], { cwd: dir, input: json, encoding: "utf8" });
  const file = () => readFileSync(path.join(dir, "src", "generated", "price-floors.json"), "utf8");
  assert.equal(run('{"PL":{"video":{"cents":3000,"currency":"EUR"}},"FR":{"home":{"cents":8500,"currency":"EUR"},"video":{"cents":2000,"currency":"EUR"}}}').status, 0);
  assert.deepEqual(Object.keys(JSON.parse(file())), ["FR", "PL"]);
  assert.deepEqual(Object.keys(JSON.parse(file()).FR), ["video", "home"]);
  const before = file();
  for (const bad of ["{}", "[]", "<html>", '{"FR":{"video":{"cents":0,"currency":"EUR"}}}', '{"FR":{"clinic":{"cents":1200,"currency":"EUR"}}}', '{"France":{"video":{"cents":2000,"currency":"EUR"}}}', '{"FR":{"video":{"cents":20.5,"currency":"EUR"}}}', '{"FR":{"video":{"cents":2000,"currency":"euro"}}}']) {
    assert.notEqual(run(bad).status, 0, bad);
    assert.equal(file(), before, `nothing is written for ${bad}`);
  }
  assert.match(run(before).stdout, /unchanged/);
  // the committed file is in the form the script writes, so the hourly job only commits when a price really changed
  const committed = readFileSync("src/generated/price-floors.json", "utf8");
  writeFileSync(path.join(dir, "src", "generated", "price-floors.json"), committed);
  assert.match(execFileSync(process.execPath, [script], { cwd: dir, input: committed, encoding: "utf8" }), /unchanged/);
});

test("scheduled jobs call televet.co, and the price job publishes again only when the list changed", () => {
  const prices = readFileSync(".github/workflows/prices.yml", "utf8"), cron = readFileSync(".github/workflows/cron.yml", "utf8");
  assert.match(prices, /https:\/\/televet\.co\/api\/price-floors/);
  assert.match(prices, /node scripts\/price-floors\.mjs/);
  assert.match(prices, /git diff --quiet -- src\/generated\/price-floors\.json/);
  assert.match(prices, /git commit[^\n]*-- src\/generated\/price-floors\.json/, "the job commits that one file and nothing else");
  assert.doesNotMatch(prices, /secrets\./, "no secret is needed");
  assert.match(cron, /vars\.APP_URL \|\| 'https:\/\/televet\.co'/);
  assert.doesNotMatch(cron + prices, /netlify\.app/);
});
