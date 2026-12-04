import { test } from "node:test";
import assert from "node:assert/strict";
import { AREAS, coversArea, idfArea, arrSlug } from "../src/lib/idf";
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
