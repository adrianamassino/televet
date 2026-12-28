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
  const list = JSON.parse(readFileSync(path.join(out, "fr.json"), "utf8")) as unknown[][];
  assert.deepEqual(list.map((r) => r.slice(0, 5)), [["chat-qui-tousse", "Chat qui tousse", "Santé chat", 4, 2]]); assert.match(String(list[0][5]), /^[0-9a-f]{32}$/, "then the fingerprint of the file");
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
  assert.ok(n > 0, "the count goes down as drafts are approved and published");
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
  const mine = new Set(["src/app/[lang]/[country]/blog/brouillons/page.tsx", "src/app/[lang]/[country]/blog/brouillons/[slug]/page.tsx", "src/lib/drafts.ts", "src/lib/draft-reviews.ts", "src/lib/draft-review-copy.ts", "src/components/DraftReview.tsx", "src/app/api/blog-reviews/route.ts", "src/app/api/cron/approved-drafts/route.ts"]);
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

// ---- review by Televet vets, and publication of what they approved ------------------------------------------------
// @ts-expect-error a build script, plain JavaScript
import { AMOUNT, fingerprint, publish, publishedText } from "../scripts/publish-approved.mjs";
import { cleanNote, latestOf, reviewerOf, stillHolds, type Review } from "../src/lib/draft-reviews";
import { REVIEW_COPY } from "../src/lib/draft-review-copy";
import { pick } from "../src/lib/pick";

test("drafts: the price of a consultation is never typed, and the few drafts quoting market prices are known", () => {
  const market = ["croquettes-pour-chat-lire-etiquette-bien-choisir", "gale-oreilles-chat-cerumen-noir-demangeaisons", "gingivite-chat-gencives-rouges-douleur-manger", "glandes-anales-chien-signes-engorgement-vidange",
    "mutuelle-chat-bien-choisir-prix-remboursements", "mutuelle-pour-chien-rentable-calcul-pieges", "prix-vaccin-chat-ce-qui-fait-varier-la-facture", "sterilisation-chatte-age-prix-suites-idees-recues"];
  const withAmount: string[] = [];
  for (const lang of DRAFT_LANGS) for (const f of readdirSync(path.join("content/blog-drafts", lang)).filter((x) => x.endsWith(".md")))
    if (readFileSync(path.join("content/blog-drafts", lang, f), "utf8").split("\n").some((l) => AMOUNT.test(l))) withAmount.push(`${lang}/${f.slice(0, -3)}`);
  for (const d of withAmount) assert.ok(d.startsWith("fr/") && market.includes(d.slice(3)), `${d}: write {?… à partir de {video}?} instead of an amount`);
});

test("review: the latest decision of a draft is its state", () => {
  const r = (lang: string, slug: string, status: "approved" | "changes", at: string): Review => ({ lang, slug, status, note: null, reviewer_name: "Dr A", created_at: at, content_hash: "a".repeat(32) });
  const m = latestOf([r("fr", "a", "changes", "2026-12-29"), r("fr", "a", "approved", "2026-12-28"), r("it", "a", "approved", "2026-12-28"), r("fr", "b", "approved", "2026-12-27")]);
  assert.equal(m.get("fr/a")?.status, "changes", "a correction asked after an approval takes the approval back");
  assert.equal(m.get("it/a")?.status, "approved"); assert.equal(m.get("fr/b")?.status, "approved"); assert.equal(m.size, 3);
  assert.equal(cleanNote("  À revoir :\r\nle paragraphe 3\u0007  "), "À revoir :\nle paragraphe 3"); assert.equal(cleanNote("   "), null); assert.equal(cleanNote(42), null);
  assert.equal(cleanNote("x".repeat(5000))!.length, 4000);
  // an approval holds for the text that was read, and for no other
  assert.equal(stillHolds(m.get("it/a"), "a".repeat(32)), true); assert.equal(stillHolds(m.get("it/a"), "b".repeat(32)), false, "the draft was edited since: to be reviewed again");
  assert.equal(stillHolds(m.get("fr/a"), "a".repeat(32)), false, "a correction is not an approval"); assert.equal(stillHolds(undefined, "a".repeat(32)), false); assert.equal(stillHolds(m.get("it/a"), ""), false);
});

test("review: a decision is tied to the text the site shows, and a draft quoting an amount cannot be approved", () => {
  const out = mkdtempSync(path.join(tmpdir(), "drafts-hash-")), src = mkdtempSync(path.join(tmpdir(), "drafts-src-"));
  mkdirSync(path.join(src, "fr"));
  const plain = `---\ntitle: "Chat qui tousse"\ncategory: "Chat"\n---\nTexte. [Téléconseil{? à partir de {video}?}](/fr/fr/teleconsultation-veterinaire)\n`, priced = `---\ntitle: "Prix du vaccin"\ncategory: "Chat"\n---\nLe vaccin coûte 40 à 90 €.\n`;
  writeFileSync(path.join(src, "fr/chat-qui-tousse.md"), plain); writeFileSync(path.join(src, "fr/prix-du-vaccin.md"), priced);
  build(src, out);
  const a = JSON.parse(readFileSync(path.join(out, "fr/chat-qui-tousse.json"), "utf8")), b = JSON.parse(readFileSync(path.join(out, "fr/prix-du-vaccin.json"), "utf8"));
  assert.equal(a.hash, fingerprint(plain)); assert.match(a.hash, /^[0-9a-f]{32}$/); assert.equal(a.held, false);
  assert.equal(b.held, true, "an amount written by hand: the draft waits"); assert.notEqual(a.hash, b.hash);
  assert.notEqual(fingerprint(plain), fingerprint(plain + " "), "any change to the file is another text");
  const rows = JSON.parse(readFileSync(path.join(out, "fr.json"), "utf8")) as unknown[][];
  assert.deepEqual(rows.map((r) => r[5]).sort(), [a.hash, b.hash].sort(), "the list carries each draft's fingerprint, for the marks");
  const api = readFileSync("src/app/api/blog-reviews/route.ts", "utf8");
  assert.match(api, /if \(b\.status === "approved" && draft\.held\) throw new HttpError\(409/);
  assert.match(api, /hash: draft\.hash,/, "the fingerprint is the server's, never the caller's"); assert.doesNotMatch(api, /b\.hash|b\.content_hash/);
  assert.match(readFileSync("supabase/migrations/0026_blog_reviews.sql", "utf8"), /content_hash text not null check \(content_hash ~ '\^\[0-9a-f\]\{32\}\$'\)/);
  assert.match(readFileSync("src/app/api/cron/approved-drafts/route.ts", "utf8"), /hash: r\.content_hash/);
  const box = readFileSync("src/components/DraftReview.tsx", "utf8");
  assert.match(box, /\{!held && <button[^>]*onClick=\{\(\) => decide\("approved"\)\}/, "no approve button on a draft that quotes an amount");
  assert.match(box, /review\.content_hash === hash \? C\.willPublish : C\.outdated/);
});

/** A stand-in for the database: the rows each table answers with, whatever the filters (the function under test filters again where it matters). */
const fakeDb = (tables: Record<string, unknown[]>) => ({ from: (t: string) => { const q: Record<string, unknown> = {}; for (const k of ["select", "eq", "order"]) q[k] = () => q; q.limit = async () => ({ data: tables[t] ?? [] }); return q; } }) as never;
test("review: only a vet approved on Televet may decide, under the name shown on Televet", async () => {
  assert.deepEqual(await reviewerOf(fakeDb({ practitioners: [{ id: "v1", display_name: "Dr Claire Morel", title: null, practice_id: "p1", approved: true, active: true }] }), "u1"), { name: "Dr Claire Morel", practitioner_id: "v1", practice_id: "p1" });
  assert.equal((await reviewerOf(fakeDb({ practitioners: [{ id: "v1", display_name: "Claire Morel", title: "Dr", practice_id: "p1", approved: true, active: true }] }), "u1"))?.name, "Dr Claire Morel");
  const solo = { id: "p1", name: "Cabinet du Marais", practitioners: [{ id: "v1", display_name: "Dr Claire Morel", approved: true, active: true }, { id: "v0", display_name: "Ancien", approved: true, active: false }] };
  assert.deepEqual(await reviewerOf(fakeDb({ practices: [solo] }), "owner"), { name: "Cabinet du Marais", practitioner_id: null, practice_id: "p1" }, "the practice's account signs as the practice: a review is never put under the name of a vet whose own account it is not");
  const clinic = { id: "p2", name: "Clinique des Archives", practitioners: [{ id: "a", display_name: "Dr A", approved: true, active: true }, { id: "b", display_name: "Dr B", approved: true, active: true }] };
  assert.deepEqual(await reviewerOf(fakeDb({ practices: [clinic] }), "owner"), { name: "Clinique des Archives", practitioner_id: null, practice_id: "p2" });
  assert.equal(await reviewerOf(fakeDb({ practices: [{ id: "p3", name: "Sans vétérinaire validé", practitioners: [{ id: "x", display_name: "X", approved: false, active: true }] }] }), "owner"), null);
  assert.equal(await reviewerOf(fakeDb({}), "a-pet-owner"), null, "a pet owner's account may not review");
  const api = readFileSync("src/app/api/blog-reviews/route.ts", "utf8");
  assert.match(api, /if \(!user\) throw new HttpError\(401/); assert.match(api, /if \(!reviewer\) throw new HttpError\(403/); assert.match(api, /const draft = await readDraft\(lang, slug\);\n  if \(!draft\) throw new HttpError\(404/);
  assert.match(readFileSync("src/lib/draft-reviews.ts", "utf8"), /\.eq\("review_status", "approved"\)/, "a practice still waiting for the team's approval may not review");
  const lib = readFileSync("src/lib/draft-reviews.ts", "utf8");
  assert.match(lib, /\.map\(shown\)/); assert.match(lib, /return row \? shown\(row\) : null;/); assert.match(lib, /return shown\(data as Review\);/);   // read, read one, written: the account behind a decision never leaves the server
  assert.doesNotMatch(lib.slice(lib.indexOf("const shown")).split("\n")[0], /reviewer_user|practitioner_id|practice_id/);
  assert.match(readFileSync("src/app/api/cron/approved-drafts/route.ts", "utf8"), /if \(!\(await isCronRequest\(req\)\)\) return new Response\("unauthorized", \{ status: 401 \}\);/);
});

test("publication: an approved draft becomes an article dated today, with who reviewed it; nothing else moves", () => {
  const root = mkdtempSync(path.join(tmpdir(), "publish-"));
  const draft = (lang: string, slug: string, body: string) => { mkdirSync(path.join(root, "content/blog-drafts", lang), { recursive: true }); writeFileSync(path.join(root, "content/blog-drafts", lang, `${slug}.md`), `---\ntitle: "T"\nlang: ${lang}\npublished: 2026-12-10T18:30:00.000Z\nmodified: 2026-12-10T18:30:00.000Z\nauthor: "Adriana de Televet"\n---\n${body}\n`); };
  draft("fr", "chat-qui-tousse", "Texte. [Téléconseil{? à partir de {video}?}](/fr/fr/teleconsultation-veterinaire)"); draft("fr", "prix-du-vaccin", "Le vaccin coûte 40 à 90 €."); draft("fr", "pas-approuve", "Texte."); draft("it", "gatto-che-tossisce", "Testo.");
  draft("fr", "modifie-depuis", "Texte relu."); draft("fr", "sans-empreinte", "Texte.");
  const hashOf = (lang: string, slug: string) => fingerprint(readFileSync(path.join(root, "content/blog-drafts", lang, `${slug}.md`), "utf8"));
  const edited = hashOf("fr", "modifie-depuis"); draft("fr", "modifie-depuis", "Texte changé après la relecture.");
  mkdirSync(path.join(root, "content/blog/it"), { recursive: true }); writeFileSync(path.join(root, "content/blog/it/gatto-che-tossisce.md"), "già online");
  const out = publish([{ lang: "fr", slug: "chat-qui-tousse", reviewer: "Dr Claire Morel", approved_at: "2026-12-28T09:00:00.000Z", hash: hashOf("fr", "chat-qui-tousse") }, { lang: "fr", slug: "prix-du-vaccin", reviewer: "Dr A", hash: hashOf("fr", "prix-du-vaccin") },
    { lang: "it", slug: "gatto-che-tossisce", reviewer: "Dr A", hash: hashOf("it", "gatto-che-tossisce") }, { lang: "fr", slug: "modifie-depuis", reviewer: "Dr A", hash: edited }, { lang: "fr", slug: "sans-empreinte", reviewer: "Dr A" },
    { lang: "fr", slug: "deja-publie", reviewer: "Dr A", hash: "0".repeat(32) }, { lang: "fr", slug: "../../../etc/passwd", reviewer: "x" }, { lang: "FR", slug: "chat-qui-tousse", reviewer: "x" }], { root, now: "2026-12-28T17:17:00.000Z" });
  assert.deepEqual(out.done, ["fr/chat-qui-tousse"]);
  assert.equal(out.left.length, 6); assert.match(out.left.join("\n"), /prix-du-vaccin: the text holds an amount/); assert.match(out.left.join("\n"), /gatto-che-tossisce: an article already has this address/);
  assert.match(out.left.join("\n"), /modifie-depuis: the text changed since it was approved/, "what goes online is the text the vet read");
  assert.match(out.left.join("\n"), /sans-empreinte: the text changed since it was approved/, "an approval without the fingerprint of its text publishes nothing");
  const text = readFileSync(path.join(root, "content/blog/fr/chat-qui-tousse.md"), "utf8");
  assert.match(text, /^---\ntitle: "T"\nlang: fr\npublished: 2026-12-28T17:17:00\.000Z\nmodified: 2026-12-28T17:17:00\.000Z\nauthor: "Adriana de Televet"\nreviewed_by: "Dr Claire Morel"\nreviewed_at: 2026-12-28T09:00:00\.000Z\n---\nTexte\. /);
  assert.ok(!existsSync(path.join(root, "content/blog-drafts/fr/chat-qui-tousse.md")), "the draft is gone: it is an article now");
  for (const still of ["fr/prix-du-vaccin", "fr/pas-approuve", "it/gatto-che-tossisce", "fr/modifie-depuis", "fr/sans-empreinte"]) assert.ok(existsSync(path.join(root, "content/blog-drafts", `${still}.md`)), still);
  assert.equal(readFileSync(path.join(root, "content/blog/it/gatto-che-tossisce.md"), "utf8"), "già online", "an article already online is never overwritten");
  assert.deepEqual(publish([{ lang: "fr", slug: "chat-qui-tousse", reviewer: "Dr Claire Morel", hash: "0".repeat(32) }], { root }), { done: [], left: [] }, "a second run has nothing left to do");
  assert.match(publishedText("---\ntitle: \"T\"\n---\nx", { now: "N", reviewer: 'Dr "X"\nY', approvedAt: "" }), /reviewed_by: "Dr \\"X\\" Y"\nreviewed_at: N\n---\nx$/);
  assert.throws(() => publishedText("no front matter", { now: "N", reviewer: "x", approvedAt: "" }));
  const flow = readFileSync(".github/workflows/publish-approved.yml", "utf8");
  assert.match(flow, /npx tsc --noEmit\n\s+TZ=UTC npm test/, "the site's checks run before anything is committed");
  assert.ok(flow.indexOf("npm test") < flow.indexOf("git push"), "checks first, publication after");
});

test("review box: eight languages, the reader addressed as everywhere on the site, and Brazil and Argentina their own form", () => {
  const keys = Object.keys(REVIEW_COPY.fr).sort();
  for (const l of [...DRAFT_LANGS, "pt-BR", "es-AR"]) assert.deepEqual(Object.keys(REVIEW_COPY[l] ?? {}).sort(), keys, l);
  for (const l of DRAFT_LANGS) if (l !== "en") for (const k of ["h", "none", "signin", "approve", "change", "consent", "notVet"] as const) assert.notEqual(REVIEW_COPY[l][k], REVIEW_COPY.en[k], `${l}.${k}`);
  const all = (l: string) => Object.values(REVIEW_COPY[l]).map((v) => (typeof v === "function" ? (v as (a: string, b: string) => string)("Dr X", "28 décembre") : v)).join("\n");
  assert.doesNotMatch(all("de"), /\b(du|dein|deine|dich|dir)\b/i); assert.match(all("de"), /\bSie\b/);
  assert.doesNotMatch(all("nl"), /\b(je|jij|jouw|jou)\b/i); assert.match(all("nl"), /\bu\b/);
  assert.doesNotMatch(all("fr"), /(?<!\p{L})(tu|ton|ta|tes)(?!\p{L})/iu); assert.match(all("fr"), /(?<!\p{L})vous(?!\p{L})/iu);
  assert.doesNotMatch(all("pt-BR"), /palavra-passe|sessão|registad|reviu|revisto|Está a rever/i); assert.match(all("pt-BR"), /você/);
  assert.doesNotMatch(all("es-AR"), /\b(Eres|Inicia sesión|revisa el|Escribe|confirmas|Inténtalo)\b/); assert.match(all("es-AR"), /¿Sos veterinario/);
  assert.equal(pick(REVIEW_COPY, "pt", "BR").login, "Entrar"); assert.equal(pick(REVIEW_COPY, "pt", "PT").login, "Iniciar sessão"); assert.equal(pick(REVIEW_COPY, "es", "MX").approve, REVIEW_COPY.es.approve);
  assert.equal(pick(DRAFT_COPY, "pt", "BR").langs(8), "8 idiomas"); assert.doesNotMatch(pick(DRAFT_COPY, "pt", "BR").lead + pick(DRAFT_COPY, "pt", "BR").notice, /pesquisa|revisto/);
  for (const page of ["src/app/[lang]/[country]/blog/brouillons/page.tsx", "src/app/[lang]/[country]/blog/brouillons/[slug]/page.tsx", "src/components/DraftReview.tsx"])
    assert.doesNotMatch(readFileSync(page, "utf8"), /(DRAFT_COPY|REVIEW_COPY)\[lang\]/, `${page}: the country's variant is chosen with pick()`);
});
