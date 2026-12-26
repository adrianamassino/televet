import { test } from "node:test";
import assert from "node:assert/strict";
import { fillSubject, parseContacts, renderMail } from "../src/lib/crm";

test("crm import: bare list of e-mails is lower-cased and de-duplicated", () => {
  const r = parseContacts("A@Clinic.fr\nb@vet.it, Dr B\nnot an email\na@clinic.fr");
  assert.deepEqual(r.rows.map((x) => x.email), ["a@clinic.fr", "b@vet.it"]);
  assert.equal(r.rows[1].name, "Dr B");
  assert.equal(r.invalid, 1);
});
test("crm import: CSV with French headers", () => {
  const r = parseContacts("email;nom;clinique;ville;pays;tags\ndr@x.fr;Dr Martin;Clinique du Parc;Lyon;fr;domicilio|nac");
  assert.deepEqual(r.rows[0], { email: "dr@x.fr", name: "Dr Martin", organization: "Clinique du Parc", city: "Lyon", country: "FR", tags: ["domicilio", "nac"] });
});
const c = { name: "Dr Martin" as string | null, organization: null, country: "FR", unsub_token: "tok" };
test("crm mail: fills the name, escapes HTML, adds the unsubscribe link", () => {
  const h = renderMail("Bonjour {{nome}},\n<b>x</b> https://televet.co/fr", c);
  assert.ok(h.includes("Bonjour Dr Martin,<br>&lt;b&gt;x&lt;/b&gt;"));
  assert.ok(h.includes('<a href="https://televet.co/fr">'));
  assert.ok(h.includes("/api/crm/unsubscribe?t=tok"));
  assert.ok(h.includes("se désinscrire"));
});
test("crm mail: no gap when the name is missing", () => {
  assert.equal(fillSubject("Bonjour {{nome}} !", { name: null, organization: null }), "Bonjour !");
  assert.ok(renderMail("Bonjour {{nome}},", { ...c, name: null }, false).includes("Bonjour,"));
});
