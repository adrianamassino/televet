import { test } from "node:test";
import assert from "node:assert/strict";
import { emailMatchesWebsite, hashCode, parseCsvLine, slugForListing } from "../src/lib/directory";

test("email-domain claim requires the clinic's own domain", () => {
  assert.equal(emailMatchesWebsite("dr@clinique-parc.fr", "https://www.clinique-parc.fr"), true);
  assert.equal(emailMatchesWebsite("dr@mail.clinique-parc.fr", "clinique-parc.fr"), true);
  assert.equal(emailMatchesWebsite("dr@gmail.com", "https://www.clinique-parc.fr"), false);
  assert.equal(emailMatchesWebsite("dr@clinique-parc.fr", null), false);
});

test("codes are hashed per claim", () => {
  assert.notEqual(hashCode("123456", "a"), hashCode("123456", "b"));
});

test("SIRENE CSV lines with quotes are parsed", () => {
  assert.deepEqual(parseCsvLine('123,"CLINIQUE ""DU PARC""",75.00Z,,Paris'), ["123", 'CLINIQUE "DU PARC"', "75.00Z", "", "Paris"]);
});

test("listing slugs are readable and unique", () => {
  assert.equal(slugForListing("Clinique Vétérinaire du Parc", "Lyon", "12345678901234"), "clinique-veterinaire-du-parc-lyon-01234");
});

import { toPlace } from "../src/lib/google-places";
test("Google Places (New) response is mapped", () => {
  const p = toPlace({ id: "ChIJ1", displayName: { text: "Clinique du Parc" }, formattedAddress: "12 rue X, 75012 Paris", websiteUri: "https://www.cliniqueduparc.fr/", businessStatus: "OPERATIONAL", types: ["veterinary_care", "point_of_interest"] });
  assert.equal(p.operational, true);
  assert.equal(p.isVet, true);
  assert.equal(p.website, "https://www.cliniqueduparc.fr/");
});

import { slugify } from "../src/lib/seo";
test("addresses: ł and ß are written l and ss, not turned into a dash", () => {
  assert.equal(slugify("Wrocław"), "wroclaw"); assert.equal(slugify("Łódź"), "lodz"); assert.equal(slugify("Białystok"), "bialystok");
  assert.equal(slugify("Gießen"), "giessen"); assert.equal(slugify("Groß-Enzersdorf"), "gross-enzersdorf"); assert.equal(slugify("WEIẞENBURG"), "weissenburg");
  assert.equal(slugify("Tromsø"), "tromso"); assert.equal(slugify("Đakovo"), "dakovo"); assert.equal(slugify("Diyarbakır"), "diyarbakir");
  assert.equal(slugForListing("Przychodnia Weterynaryjna Łapa", "Wrocław", "node/123456789"), "przychodnia-weterynaryjna-lapa-wroclaw-56789");
  assert.equal(slugForListing("Tierarztpraxis Dr. Groß", "Gießen", "4711"), "tierarztpraxis-dr-gross-giessen-4711");
});
test("addresses: the ones already on the site do not move", () => {
  // towns of the countries published before 27/12 (France, Italy, Spain, Argentina): same address as before the ł/ß rule
  for (const [name, slug] of [["Vandœuvre-lès-Nancy", "vand-uvre-les-nancy"], ["Schœlcher", "sch-lcher"], ["Marcq-en-Barœul", "marcq-en-bar-ul"], ["Saint-Étienne", "saint-etienne"], ["L'Haÿ-les-Roses", "l-hay-les-roses"],
    ["Reggio nell'Emilia", "reggio-nell-emilia"], ["Forlì", "forli"], ["A Coruña", "a-coruna"], ["Logroño", "logrono"], ["San Miguel de Tucumán", "san-miguel-de-tucuman"], ["München", "munchen"], ["São Paulo", "sao-paulo"], ["Paris 4e", "paris-4e"]])
    assert.equal(slugify(name), slug, name);
});

import regions from "../src/lib/geo/regions.json";
test("addresses: a region is never named by a word that lost its first letter", () => {
  const all = Object.values(regions as Record<string, { code: string; slug: string; name: string }[]>).flat();
  assert.equal(all.find((r) => r.code === "PL-LD")?.slug, "lodz", "Łódź");
  for (const r of all) if (/[łß]/i.test(r.name)) assert.equal(r.slug, slugify(r.name), `${r.code} ${r.name}`);
});
