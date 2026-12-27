import { test } from "node:test";
import assert from "node:assert/strict";
import { clinicKeys, csvRows, listingFor, parseClinics } from "../src/lib/clinic-import";

test("clinic import: quoted cells keep their separator and their line break", () => {
  const r = csvRows('name,address\n"Clinique du Parc, Lyon","12 rue des Lilas\nBâtiment B"\n\nCabinet B,"dit ""Le Chêne"""');
  assert.deepEqual(r, [["name", "address"], ["Clinique du Parc, Lyon", "12 rue des Lilas\nBâtiment B"], ["Cabinet B", 'dit "Le Chêne"']]);
});
test("clinic import: the separator is the one of the header row (; , or tab)", () => {
  assert.deepEqual(csvRows("nom;ville\nA, B;Lyon")[1], ["A, B", "Lyon"]);
  assert.deepEqual(csvRows("name\tcity\nA;B\tPorto")[1], ["A;B", "Porto"]);
  assert.deepEqual(csvRows("\uFEFFname,city\nA,Gent")[0], ["name", "city"]);
});
test("clinic import: columns are found by their header, in any language and order", () => {
  const fr = parseClinics("Ville;Code postal;Nom;Adresse;Téléphone;Site web;E-mail\nLyon;69003;Clinique du Parc;12 rue des Lilas;04 00 00 00 00;cliniqueduparc.example;Contact@CliniqueDuParc.example");
  assert.deepEqual(fr.rows, [{ name: "Clinique du Parc", address: "12 rue des Lilas", postal_code: "69003", city: "Lyon", phone: "04 00 00 00 00", website: "https://cliniqueduparc.example", email: "contact@cliniqueduparc.example", lat: null, lng: null }]);
  const pt = parseClinics("Nome,Morada,Código Postal,Cidade,Telefone\nClínica do Tejo,Rua A 1,1000-001,Lisboa,210000000");
  assert.equal(pt.rows[0].city, "Lisboa"); assert.equal(pt.rows[0].postal_code, "1000-001"); assert.equal(pt.rows[0].address, "Rua A 1");
  const de = parseClinics("Name;Straße;PLZ;Ort;Telefon;Webseite\nTierarztpraxis Spree;Uferweg 3;10115;Berlin;030 000000;https://spree.example");
  assert.deepEqual([de.rows[0].address, de.rows[0].postal_code, de.rows[0].city, de.rows[0].website], ["Uferweg 3", "10115", "Berlin", "https://spree.example"]);
  const br = parseClinics("Razão Social;Logradouro;CEP;Município\nClínica Vet Paulista;Av. B 200;01310-100;São Paulo");
  assert.deepEqual([br.rows[0].name, br.rows[0].postal_code, br.rows[0].city], ["Clínica Vet Paulista", "01310-100", "São Paulo"]);
  const nl = parseClinics("Naam;Adres;Postcode;Gemeente\nDierenartspraktijk Schelde;Kaai 4;2000;Antwerpen");
  assert.equal(nl.rows[0].city, "Antwerpen");
  const pl = parseClinics("Nazwa;Ulica;Kod pocztowy;Miasto\nPrzychodnia Wisła;Długa 5;00-001;Warszawa");
  assert.deepEqual([pl.rows[0].postal_code, pl.rows[0].city], ["00-001", "Warszawa"]);
});
test("clinic import: a file without a name column is refused, an empty one too", () => {
  assert.equal(parseClinics("ville;code postal\nLyon;69003").error, "no_name_column");
  assert.equal(parseClinics("   \n ").error, "empty");
});
test("clinic import: rows without a name are skipped, the same clinic twice is one clinic", () => {
  const r = parseClinics("name;postal code;address\nClinique A;69003;1 rue X\n;69004;2 rue Y\nCLINIQUE  A;69003;\nClinique A;;1 Rue X\nClinique A;75001;9 rue Z");
  assert.equal(r.rows.length, 2); assert.equal(r.skipped, 1); assert.equal(r.duplicates, 2);
  assert.deepEqual(r.rows.map((x) => x.postal_code), ["69003", "75001"]);
});
test("clinic import: a wrong e-mail or a wrong position is left out, not the clinic", () => {
  const r = parseClinics("name;email;lat;lng\nA Vet;not-an-email;45,76;4,84\nB Vet;b@vet.example;0;0\nC Vet;c@vet.example;95;4");
  assert.deepEqual(r.rows.map((x) => [x.email, x.lat, x.lng]), [[null, 45.76, 4.84], ["b@vet.example", null, null], ["c@vet.example", null, null]]);
});
test("clinic import: the directory entry is the same when the same file is loaded twice", () => {
  const row = parseClinics("name;postal code;city;phone\nClínica do Tejo;1000-001;Lisboa;210000000").rows[0];
  const a = listingFor(row, "PT", "Elenco DGAV 2026"), b = listingFor({ ...row, name: "CLINICA DO TEJO" }, "PT", "Elenco DGAV 2026");
  assert.equal(a.source, "manual"); assert.equal(a.source_ref, b.source_ref); assert.match(a.source_ref, /^elenco-dgav-2026:[0-9a-f]{16}$/);
  assert.match(a.slug, /^clinica-do-tejo-lisboa-[0-9a-f]{5}$/); assert.equal(a.country, "PT"); assert.equal(a.phone, "210000000");
  assert.notEqual(listingFor(row, "BR", "Elenco DGAV 2026").source_ref, a.source_ref);
  assert.ok(clinicKeys({ name: "Clínica do Tejo", postal_code: "1000-001" }).includes(clinicKeys({ name: "clinica do tejo ", postal_code: "1000 001" })[0]));
});
