import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DIR } from "../src/app/[lang]/[country]/annuaire/copy";
import { SR } from "../src/app/[lang]/[country]/recherche/copy";
import { faqFor, faqLanguages } from "../src/lib/faq";
import { PROFILE } from "../src/lib/profile-copy";
import { LEGAL, PRICING } from "../src/lib/site-copy";

// A language the site is offered in must be complete: no page half in English, no FAQ in French (Adriana, 27/12/2026,
// about Polish). COMPLETE lists the languages that are; add a language here once every text below exists in it.
const COMPLETE = ["pl", "pt", "de", "nl"];

type Tree = unknown;
const leaves = (v: Tree, p = ""): [string, unknown][] =>
  Array.isArray(v) ? v.flatMap((x, i) => leaves(x, `${p}[${i}]`))
    : v && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => leaves(x, p ? `${p}.${k}` : k))
      : [[p, v]];

const COPY: Record<string, Record<string, Tree>> = { "search results (SR)": SR, "clinic and vet pages (PROFILE)": PROFILE, "pricing page (PRICING)": PRICING as never, "legal pages (LEGAL)": LEGAL, "directory (DIR)": DIR };
// words that are the same in English and in the other language (a brand, a unit, a loan word)
const SAME_OK = /^(Parking|min|Televet.*|Blog|FAQ)$/;

for (const lang of COMPLETE) {
  test(`${lang}: every text of the search, profile, pricing, legal and directory pages exists, and none is left in English`, () => {
    for (const [name, copy] of Object.entries(COPY)) {
      assert.ok(copy[lang], `${name}: no "${lang}"`);
      const en = new Map(leaves(copy.en)), own = new Map(leaves(copy[lang]));
      for (const [key, value] of en) {
        assert.ok(own.has(key), `${name}: "${key}" is missing in ${lang}`);
        const mine = own.get(key);
        assert.equal(typeof mine, typeof value, `${name}: "${key}" has another shape in ${lang}`);
        if (typeof value === "string" && value.length > 3 && !SAME_OK.test(value)) assert.notEqual(mine, value, `${name}: "${key}" is still in English in ${lang} ("${value}")`);
      }
    }
  });

}

// The FAQ page of a language shows that language (it used to show French everywhere but in France).
for (const lang of ["it", "en", "es", "pl", "pt", "de", "nl"]) {
  test(`${lang}: the FAQ exists in that language, question for question`, () => {
    assert.ok(faqLanguages().includes(lang));
    const fr = faqFor("fr").items, own = faqFor(lang);
    assert.equal(own.translated, true);
    assert.equal(own.items.length, fr.length, "as many questions as in French");
    own.items.forEach((x, i) => { assert.ok(x.q.length > 8 && x.a.length > 20, `question ${i + 1}`); assert.notEqual(x.q, fr[i].q); assert.notEqual(x.a, fr[i].a); });
    const page = readFileSync("src/app/[lang]/[country]/faq/page.tsx", "utf8");
    for (const dict of ["TITLE", "DESC", "H1"]) assert.match(page, new RegExp(`const ${dict}: Record<string, string> = \\{[^\\n]*\\b${lang}: "`), `FAQ page ${dict} in ${lang}`);
  });
}

for (const lang of COMPLETE) {

  test(`${lang}: account, payment, password, video call and reminder texts exist in that language`, () => {
    for (const f of ["src/components/OwnerAccount.tsx", "src/app/booking/[id]/page.tsx", "src/components/AppPay.tsx", "src/components/ResetPassword.tsx", "src/components/JoinVideo.tsx", "src/lib/pet-reminder-mail.ts", "src/app/[lang]/[country]/compte/page.tsx", "src/app/[lang]/[country]/blog/page.tsx"])
      assert.match(readFileSync(f, "utf8"), new RegExp(`(^|[{,\\s])${lang}: ?[{"]`, "m"), `${f}: no "${lang}"`);
  });
}

test("legal pages exist in Spanish and Polish too (they showed English)", () => {
  for (const lang of ["es", "pl"]) {
    const en = leaves(LEGAL.en), own = new Map(leaves(LEGAL[lang]));
    for (const [key, value] of en) { assert.ok(own.has(key), `${lang}: ${key}`); assert.notEqual(own.get(key), value, `${lang}: ${key} is still in English`); }
  }
});

test("Polish numbers: the word follows the number (1 rok, 3 lata, 5 lat; 1 klinika, 2 kliniki, 5 klinik)", () => {
  const years = PROFILE.pl.yearsOf!, clinics = DIR.pl.clinics, found = SR.pl.found;
  assert.deepEqual([1, 2, 4, 5, 12, 14, 21, 22, 25, 30].map(years), ["1 rok doświadczenia", "2 lata doświadczenia", "4 lata doświadczenia", "5 lat doświadczenia", "12 lat doświadczenia", "14 lat doświadczenia", "21 lat doświadczenia", "22 lata doświadczenia", "25 lat doświadczenia", "30 lat doświadczenia"]);
  assert.deepEqual([1, 2, 5, 12, 22, 25].map(clinics), ["1 klinika", "2 kliniki", "5 klinik", "12 klinik", "22 kliniki", "25 klinik"]);
  assert.deepEqual([1, 2, 5].map(found), ["1 weterynarz", "2 weterynarzy", "5 weterynarzy"]);
});

test("German, Dutch and Portuguese numbers: one vet, two vets; one year, two years", () => {
  assert.deepEqual([1, 2, 7].map(SR.de.found), ["1 Tierarzt", "2 Tierärzte", "7 Tierärzte"]);
  assert.deepEqual([1, 2].map(SR.nl.found), ["1 dierenarts", "2 dierenartsen"]);
  assert.deepEqual([1, 2].map(SR.pt.found), ["1 veterinário", "2 veterinários"]);
  assert.deepEqual([1, 3].map(DIR.de.clinics), ["1 Praxis", "3 Praxen"]);
  assert.deepEqual([1, 3].map(DIR.nl.clinics), ["1 praktijk", "3 praktijken"]);
  assert.deepEqual([1, 3].map(DIR.pt.clinics), ["1 clínica", "3 clínicas"]);
  assert.deepEqual([1, 4].map(PROFILE.de.yearsOf!), ["1 Jahr Erfahrung", "4 Jahre Erfahrung"]);
  assert.deepEqual([1, 4].map(PROFILE.pt.yearsOf!), ["1 ano de experiência", "4 anos de experiência"]);
});

// Brazil and Portugal share the language, not the words (Adriana, 27/12/2026: every country reads its own variant).
test("Brazil reads the Portuguese pages in its own Portuguese; Portugal keeps its own", async () => {
  const { sr } = await import("../src/app/[lang]/[country]/recherche/copy");
  const { pc } = await import("../src/lib/profile-copy");
  const { pick } = await import("../src/lib/pick");
  assert.equal(sr("pt", "pt").book, "Marcar"); assert.equal(sr("pt", "br").book, "Agendar");
  assert.equal(sr("pt", "br").secH, "Veterinários a domicílio"); assert.equal(sr("pt", "br").covers, "Vai até sua casa");
  assert.equal(pc("pt", "pt").team, "A equipa"); assert.equal(pc("pt", "br").team, "A equipe");
  assert.equal(pc("pt", "BR").types.home, "A domicílio"); assert.equal(pc("pt", "br").yearsOf!(2), "2 anos de experiência");
  assert.match(pick(LEGAL, "pt", "pt").terms[2][1], /antes da marcação/); assert.match(pick(LEGAL, "pt", "br").terms[2][1], /antes do agendamento/);
  assert.equal(sr("de", "at"), sr("de", "de")); assert.equal(pc("nl", "be"), pc("nl"));
  const { linkCopy } = await import("../src/lib/site-links");
  const { FRAME } = await import("../src/lib/species-content");
  assert.equal(linkCopy("pt", "pt").home, "Veterinário ao domicílio"); assert.equal(linkCopy("pt", "br").home, "Veterinário a domicílio"); assert.equal(linkCopy("pt").home, "Veterinário ao domicílio");
  assert.equal(pick(DIR, "pt", "pt").book, "Marcar consulta"); assert.equal(pick(DIR, "pt", "br").book, "Agendar consulta");
  assert.equal(FRAME.pt.book, "Marcar consulta"); assert.equal(FRAME["pt-BR"].book, "Agendar consulta"); assert.match(FRAME["pt-BR"].modes.home, /^A domicílio: o veterinário vai até sua casa/);
  // Argentina: "vos" in the orders, never in "Habla" (= "speaks") in front of the languages of a vet
  assert.equal(sr("es", "ar").emptyText.startsWith("Probá"), true); assert.equal(sr("es", "ar").langs, "Habla"); assert.equal(sr("es", "es").emptyText.startsWith("Prueba"), true);
  const page = (f: string) => readFileSync(f, "utf8");
  assert.match(page("src/app/[lang]/[country]/recherche/page.tsx"), /sr\(lang, country\)/);
  for (const f of ["src/app/[lang]/[country]/veterinaire/[slug]/page.tsx", "src/app/[lang]/[country]/veterinaire/[slug]/[vet]/page.tsx"]) assert.doesNotMatch(page(f), /pc\(lang\)/, f);
  assert.match(page("src/app/[lang]/[country]/legal/[doc]/page.tsx"), /pick\(LEGAL, lang, country\)/);
  assert.match(page("src/lib/faq.ts"), /country\.toUpperCase\(\) === "BR" \? brazilian\(f\.items\)/);
  assert.match(page("src/components/BookingFlow.tsx"), /br \? T_BR : T\[/);
  assert.match(page("src/components/OwnerAccount.tsx"), /country\?\.toUpperCase\(\) === "BR" \? BR : T\[/);
  for (const f of ["src/app/booking/[id]/page.tsx", "src/components/ResetPassword.tsx", "src/components/ClaimListing.tsx", "src/lib/pet-reminder-mail.ts"]) assert.match(page(f), /T\["pt-BR"\] = brazilian\(T\.pt\)/, f);
  // no page reads the directory, footer or town texts by language alone any more
  for (const f of ["src/app/[lang]/[country]/page.tsx", "src/app/[lang]/[country]/annuaire/page.tsx", "src/app/[lang]/[country]/annuaire/[city]/page.tsx", "src/app/[lang]/[country]/annuaire/[city]/[listing]/page.tsx"]) assert.doesNotMatch(page(f), /DIR\[lang\] \?\? DIR\.en/, f);
  assert.match(page("src/components/FooterLinks.tsx"), /linkCopy\(lang, country\)/);
  assert.doesNotMatch(page("src/app/[lang]/[country]/[service]/[city]/page.tsx"), /\[base\(lang\)\] \?\? (H1|META|UI)\.en/);
});

// The vet space and the pet health record keep their texts as arrays in a fixed order of languages (fr, it, en, es and
// sometimes pl): Portuguese, German and Dutch are written in src/lib/more-languages.ts, key for key.
test("vet space, home visits and health record: every text exists in Portuguese, German and Dutch (health record: Polish too)", async () => {
  const { more, moreKeys, moreLanguages } = await import("../src/lib/more-languages");
  const { X } = await import("../src/lib/vet-extra-copy");
  const { H } = await import("../src/lib/pet-health-copy");
  const keysOf = (file: string, n: number) => [...readFileSync(file, "utf8").matchAll(new RegExp(`(?:^|[\\s{,])(\\w+): \\[\\s*(?:"(?:[^"\\\\]|\\\\.)*"\\s*,\\s*){${n - 1}}"(?:[^"\\\\]|\\\\.)*"\\s*\\]`, "gm"))].map((m) => m[1]);
  const dash = keysOf("src/components/VetDashboard.tsx", 5), home = keysOf("src/components/vet/HomeVisits.tsx", 5);
  assert.ok(dash.length > 100 && home.length > 20, "the arrays of the components are found");
  for (const lang of ["pt", "de", "nl"]) {
    for (const k of [...dash, ...Object.keys(X)]) assert.ok(more("vet", lang, k), `vet space: "${k}" in ${lang}`);
    for (const k of home) assert.ok(more("homeVisits", lang, k), `home visits: "${k}" in ${lang}`);
  }
  assert.deepEqual(moreLanguages("health").sort(), ["de", "nl", "pl", "pt"]);
  for (const lang of ["pl", "pt", "de", "nl"]) for (const [k, v] of Object.entries(H)) {
    const own = more("health", lang, k); assert.ok(own, `health record: "${k}" in ${lang}`);
    assert.equal(own!.includes("{n}"), v[2].includes("{n}"), `health record: "${k}" keeps its number in ${lang}`);
  }
  assert.equal(moreKeys("vet", "de").length, moreKeys("vet", "pt").length);
  assert.equal(more("vet", "de", "days")!.split(",").length, 7);
  // Brazil reads them in its own Portuguese; a language written in the arrays themselves is left to them
  assert.equal(more("vet", "pt", "setBooking"), "Marcação online"); assert.equal(more("vet", "pt", "setBooking", "br"), "Agendamento online");
  assert.equal(more("health", "pt", "reading", "BR"), "Lendo…"); assert.equal(more("vet", "fr", "title"), undefined);
  for (const [f, set] of [["src/components/VetDashboard.tsx", "vet"], ["src/components/ProSignup.tsx", "vet"], ["src/components/vet/HomeVisits.tsx", "homeVisits"], ["src/components/PetHealth.tsx", "health"]])
    assert.match(readFileSync(f, "utf8"), new RegExp(`more\\("${set}", lang, k, country\\) \\?\\? `), f);
  for (const f of ["src/components/ProSignup.tsx", "src/components/vet/ConsultPicker.tsx"]) for (const lang of ["pt", "de", "nl"]) assert.match(readFileSync(f, "utf8"), new RegExp(`\\n  ${lang}: \\{ `), `${f}: ${lang}`);
});

test("the names of the services are the same on every page of a language", () => {
  // tele-advice and video consultation each have one name per language: a second name reads as a second service
  const about = readFileSync("src/app/[lang]/[country]/about-copy.ts", "utf8");
  for (const old of ["Teleconselho", "teleconselho", "Teleadvies", "teleadvies", "Telekonsultation", "Telefon-/Videoberatung"]) assert.doesNotMatch(about, new RegExp(old), old);
});

test("a page without a description of its own never shows the French one in another language", () => {
  const layout = readFileSync("src/app/[lang]/[country]/layout.tsx", "utf8");
  assert.match(layout, /export async function generateMetadata[\s\S]{0,300}description: pick\(HOME, lang, country\)\.desc/);
  // service pages: the two French buttons are shown on French pages only
  assert.doesNotMatch(readFileSync("src/app/[lang]/[country]/[service]/page.tsx", "utf8"), /\{d\.svc === "video" \? "Voir les vétérinaires en visio"/);
  // the list of articles has a title and a description in the language of the page
  const blog = readFileSync("src/app/[lang]/[country]/blog/page.tsx", "utf8");
  for (const l of ["fr", "it", "en", "es", "pl", "pt", "de", "nl"]) assert.match(blog, new RegExp(`\\n  ${l}: \\{ title: "Blog — `), l);
});

test("Polish pages do not show the French abbreviation NAC", () => {
  const src = readFileSync("src/app/[lang]/[country]/about-copy.ts", "utf8");
  const pl = src.split("\n").filter((line) => /[ąćęłńśźż]/.test(line));
  assert.ok(pl.length > 3, "the Polish lines are found");
  for (const line of pl) assert.doesNotMatch(line, /\bNAC\b/, line.slice(0, 80));
});

test("Argentina reads rioplatense Spanish: voseo, 'turno' with its gender, no change to nouns", async () => {
  const { voseo } = await import("../src/lib/voseo");
  assert.equal(voseo("Elige tu veterinario y reserva una cita."), "Elegí tu veterinario y reservá un turno.");
  assert.equal(voseo("Puedes pedir el reembolso. Si tienes dudas, escríbenos."), "Podés pedir el reembolso. Si tenés dudas, escribinos.");
  assert.equal(voseo("Tu reserva está confirmada. Consulta tu cuenta."), "Tu reserva está confirmada. Consultá tu cuenta.");
  assert.equal(voseo("las notas del veterinario"), "las notas del veterinario");
  assert.equal(voseo("¿Cancelar esta cita?"), "¿Cancelar este turno?");
  const src = (f: string) => readFileSync(f, "utf8");
  for (const f of ["src/components/BookingFlow.tsx", "src/components/OwnerAccount.tsx", "src/components/ChatWidget.tsx", "src/lib/profile-copy.ts", "src/lib/species-content.ts"]) assert.match(src(f), /voseo\(/, `${f}: Argentine variant`);
});
