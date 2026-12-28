import { test } from "node:test";
import assert from "node:assert/strict";
import { AREAS, coversArea, idfArea, idfAreaOf, arrSlug } from "../src/lib/idf";
import { buildEntries } from "../src/lib/sitemap";

test("Paris and Île-de-France areas", () => {
  assert.equal(AREAS.filter((a) => a.kind === "arr").length, 20);
  assert.equal(arrSlug(1), "paris-1er");
  assert.deepEqual(idfArea("paris-16e")!.codes, ["75016", "75116"]);
  assert.equal(new Set(AREAS.map((a) => a.slug)).size, AREAS.length, "slugs are unique");
  for (const a of AREAS) for (const n of a.near ?? []) assert.ok(idfArea(n), `${a.slug} → ${n}`);
});

test("a vet covers an area by postal code, zone or radius", () => {
  const p15 = idfArea("paris-15e")!, boulogne = idfArea("boulogne-billancourt")!, paris = idfArea("paris")!, h92 = idfArea("hauts-de-seine")!;
  assert.ok(coversArea(p15, { postal_code: "75015" }));
  assert.ok(coversArea(paris, { postal_code: "75015" }));
  assert.ok(!coversArea(boulogne, { postal_code: "75015" }));
  assert.ok(coversArea(h92, { service_zones: [{ postal_codes: ["92100"] }] }));
  assert.ok(coversArea(boulogne, { service_zones: [{ center_lat: 48.8401, center_lng: 2.293, radius_km: 5 }] }));
  assert.ok(!coversArea(boulogne, { service_zones: [{ center_lat: 48.8871, center_lng: 2.3848, radius_km: 3 }] }));
});

test("area pages are in the French sitemap", () => {
  const e = buildEntries({ countries: ["FR"], faqLangs: [], blog: [], practices: [], directoryCities: [] });
  const paths = new Set(e.map((x) => x.path));
  assert.ok(paths.has("/fr/fr/veterinaire-a-domicile/paris"));
  assert.ok(paths.has("/fr/fr/veterinaire-a-domicile/paris-15e"));
  assert.ok(paths.has("/fr/fr/veterinaire-a-domicile/ile-de-france"));
});

test("a place of Paris and its region typed in the search is recognised by name or code", () => {
  assert.equal(idfAreaOf("Paris")!.slug, "paris");
  assert.equal(idfAreaOf(" paris, France ")!.slug, "paris");
  assert.equal(idfAreaOf("75")!.slug, "paris");
  assert.equal(idfAreaOf("92")!.slug, "hauts-de-seine");
  assert.equal(idfAreaOf("Hauts-de-Seine")!.slug, "hauts-de-seine");
  assert.equal(idfAreaOf("Île-de-France")!.slug, "ile-de-france");
  assert.equal(idfAreaOf("Paris 11")!.slug, "paris-11e");
  assert.equal(idfAreaOf("paris 1er")!.slug, "paris-1er");
  assert.equal(idfAreaOf("Paris 16ème arrondissement")!.slug, "paris-16e");
  assert.equal(idfAreaOf("75116")!.slug, "paris-16e");
  assert.equal(idfAreaOf("Vincennes")!.slug, "vincennes");
  assert.equal(idfAreaOf("94300")!.slug, "vincennes");
  for (const x of ["", "Lyon", "Paris 21", "13", "69001", "Milano", "x".repeat(80)]) assert.equal(idfAreaOf(x), undefined, x);
});

test("a vet with postal zones for Paris and nearby towns is found for a place typed by name", () => {
  const zones = [{ postal_codes: ["75001", "75011", "75020", "75000", "92100", "94300"] }];
  for (const q of ["Paris", "75", "paris 11e", "Boulogne-Billancourt", "92", "Vincennes", "Île-de-France"]) assert.ok(coversArea(idfAreaOf(q)!, { service_zones: zones }), q);
  for (const q of ["Paris 15", "Versailles", "78", "Montreuil"]) assert.ok(!coversArea(idfAreaOf(q)!, { service_zones: zones }), q);
});
