import { test } from "node:test";
import assert from "node:assert/strict";
import { pageType, visitSource } from "../src/lib/visit-source";

test("the origin of a visit is read from the referring site and the campaign tags", () => {
  assert.deepEqual(visitSource("www.google.fr", null, null), { channel: "search", source: "Google" });
  assert.deepEqual(visitSource(null, "chatgpt.com", null), { channel: "ai", source: "ChatGPT" });
  assert.deepEqual(visitSource("claude.ai", null, null), { channel: "ai", source: "Claude" });
  assert.deepEqual(visitSource("gemini.google.com", null, null), { channel: "ai", source: "Gemini" });
  assert.deepEqual(visitSource("l.instagram.com", null, null), { channel: "social", source: "Instagram" });
  assert.deepEqual(visitSource(null, "brevo", "email"), { channel: "email", source: "brevo" });
  assert.deepEqual(visitSource(null, "google", "cpc"), { channel: "campaign", source: "google" });
  assert.deepEqual(visitSource("", "", ""), { channel: "direct", source: "Diretto" });
  assert.deepEqual(visitSource("example.org", null, null), { channel: "referral", source: "example.org" });
});

test("the kind of page is read from its address", () => {
  assert.equal(pageType("/fr/fr"), "home");
  assert.equal(pageType("/fr/fr/blog/chien-qui-tousse"), "article");
  assert.equal(pageType("/es/ar/recherche"), "search");
  assert.equal(pageType("/fr/fr/reserver/dr-x"), "booking");
  assert.equal(pageType("/fr/fr/veterinaire/dr-x"), "profile");
  assert.equal(pageType("/es/ar/annuaire/cordoba"), "directory");
  assert.equal(pageType("/fr/fr/veterinaire-a-domicile/paris"), "service");
});
