import { test } from "node:test";
import assert from "node:assert/strict";
import { visitorLocale } from "../src/lib/visitor-locale";
import { COUNTRIES } from "../src/lib/countries";

const h = (o: Record<string, string>) => new Headers(o);
const geo = (code: string) => Buffer.from(JSON.stringify({ country: { code } })).toString("base64");

test("visitor locale: language of the browser when no country is known", () => {
  assert.deepEqual(visitorLocale(h({ "accept-language": "it-IT,it;q=0.9,en;q=0.8" })), { lang: "it", country: "it" });
  assert.deepEqual(visitorLocale(h({ "accept-language": "en-US,en;q=0.9" })), { lang: "en", country: "gb" });
  assert.deepEqual(visitorLocale(h({})), { lang: "fr", country: "fr" });
  assert.deepEqual(visitorLocale(h({ "accept-language": "ja" })), { lang: "fr", country: "fr" });
});

test("visitor locale: the country wins when we serve it, with the visitor's language if that country has it", () => {
  assert.deepEqual(visitorLocale(h({ "x-nf-geo": geo("IT"), "accept-language": "fr-FR,fr;q=0.9" })), { lang: COUNTRIES.IT.languages.includes("fr") ? "fr" : COUNTRIES.IT.languages[0], country: "it" });
  assert.deepEqual(visitorLocale(h({ "x-country": "es", "accept-language": "es-ES" })), { lang: "es", country: "es" });
  // a country we do not serve falls back to the language
  assert.deepEqual(visitorLocale(h({ "x-nf-geo": geo("ZZ"), "accept-language": "de-DE" })), { lang: "de", country: "de" });
  // Dutch is spoken on the Belgian version: a Dutch reader from a country we do not serve reads it there, not in English
  assert.deepEqual(visitorLocale(h({ "x-country": "NL", "accept-language": "nl-NL,nl;q=0.9,en;q=0.8" })), { lang: "nl", country: "be" });
  // broken geo header: ignored
  assert.deepEqual(visitorLocale(h({ "x-nf-geo": "not-base64-json", "accept-language": "pl" })), { lang: "pl", country: "pl" });
});

test("visitor locale: always a pair the site really serves", () => {
  for (const al of ["fr", "it", "en", "es", "pt", "de", "pl", "nl", "ja", ""]) for (const cc of ["", ...Object.keys(COUNTRIES)]) {
    const { lang, country } = visitorLocale(h({ ...(al ? { "accept-language": al } : {}), ...(cc ? { "x-country": cc } : {}) }));
    const cfg = COUNTRIES[country.toUpperCase()];
    assert.ok(cfg, `unknown country ${country}`);
    assert.ok(cfg.languages.includes(lang), `${lang} is not a language of ${country}`);
  }
});

// 27/12/2026: "every Spanish-speaking country should have its own page" (Adriana).
test("every Spanish-speaking country has its own version, and its visitors land on it", () => {
  const spanish = ["ES", "MX", "AR", "UY", "CL", "CO", "PE", "EC", "BO", "VE", "PY", "CR", "PA", "DO", "GT", "HN", "SV", "NI", "PR"];
  for (const cc of spanish) {
    assert.ok(COUNTRIES[cc], cc);
    assert.equal(COUNTRIES[cc].languages.includes("es"), true, cc);
    assert.deepEqual(visitorLocale(new Headers({ "cf-ipcountry": cc, "accept-language": "es-419,es;q=0.9" })), { lang: "es", country: cc.toLowerCase() }, cc);
    assert.doesNotThrow(() => new Intl.NumberFormat(COUNTRIES[cc].locale, { style: "currency", currency: COUNTRIES[cc].currency }).format(20), cc);
  }
  assert.equal(COUNTRIES.CU, undefined, "Cuba is left out: the payment providers cannot serve it");
  assert.deepEqual(visitorLocale(new Headers({ "cf-ipcountry": "PR", "accept-language": "en-US,en;q=0.9" })), { lang: "en", country: "pr" }, "Puerto Rico also speaks English");
  assert.deepEqual(visitorLocale(new Headers({ "cf-ipcountry": "CU", "accept-language": "es" })), { lang: "es", country: "es" }, "a country we do not serve gets the default version of its language");
});
