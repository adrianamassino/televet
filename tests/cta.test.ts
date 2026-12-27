import { test } from "node:test";
import assert from "node:assert/strict";
import { CTA, ctaCopy } from "../src/lib/cta-copy";

test("conversion button texts exist in the eight languages of the site and share the same keys", () => {
  for (const l of ["fr", "it", "en", "es", "pt", "pl", "de", "nl"]) assert.ok(CTA[l], l);
  const keys = Object.keys(CTA.fr).sort();
  for (const [l, c] of Object.entries(CTA)) assert.deepEqual(Object.keys(c).sort(), keys, l);
  assert.equal(ctaCopy("pt-BR").sticky, CTA.pt.sticky);
  assert.equal(ctaCopy("ja").sticky, CTA.en.sticky); // a language the site does not have reads English
  assert.notEqual(ctaCopy("de").sticky, CTA.en.sticky); assert.notEqual(ctaCopy("nl").sticky, CTA.en.sticky);
  // "today" joins the hour: "heute um 18:30", "vandaag om 18:30", "hoje às 18:30"
  assert.equal(CTA.de.at("Dr. X", `${CTA.de.today} 18:30`), "Dr. X ist per Video für Sie da: heute um 18:30.");
  assert.equal(CTA.nl.at("Dr. X", `${CTA.nl.today} 18:30`), "Dr. X staat via video voor u klaar: vandaag om 18:30.");
  assert.equal(CTA.pt.at("Dr. X", `${CTA.pt.today} 18:30`), "Dr. X pode responder por vídeo hoje às 18:30.");
  assert.match(CTA.fr.at("Dr X", "aujourd'hui 18:30"), /Dr X.*visio/);
});
