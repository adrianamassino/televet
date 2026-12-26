import { test } from "node:test";
import assert from "node:assert/strict";
import { CTA, ctaCopy } from "../src/lib/cta-copy";

test("conversion button texts exist in fr, it, en, es and share the same keys", () => {
  for (const l of ["fr", "it", "en", "es"]) assert.ok(CTA[l], l);
  const keys = Object.keys(CTA.fr).sort();
  for (const [l, c] of Object.entries(CTA)) assert.deepEqual(Object.keys(c).sort(), keys, l);
  assert.equal(ctaCopy("pt-BR").sticky, CTA.pt.sticky);
  assert.equal(ctaCopy("de").sticky, CTA.en.sticky);
  assert.match(CTA.fr.at("Dr X", "aujourd'hui 18:30"), /Dr X.*visio/);
});
