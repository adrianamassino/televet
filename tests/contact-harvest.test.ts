import { test } from "node:test";
import assert from "node:assert/strict";
import { contactLinks, emailsIn, hostOf, isGeneric, pickEmail, robotsAllows, serviceTags } from "../src/lib/contact-harvest";

test("harvest: addresses come from mailto links and from the text, once each, in lower case", () => {
  const html = `<a href="mailto:Contact@Clinique-Parc.example?subject=RDV">Écrire</a> <p>ou accueil@clinique-parc.example.</p><a href='mailto:contact%40clinique-parc.example'>x</a>`;
  assert.deepEqual(emailsIn(html), ["contact@clinique-parc.example", "accueil@clinique-parc.example"]);
});
test("harvest: page code, images and addresses meant for something else are not contacts", () => {
  const html = `<script>var dsn="abc123@o99.ingest.sentry.io"; var x = "dev@secret-in-script.example";</script><img src="logo@2x.png">
    <p>no-reply@clinique.example dpo@clinique.example webmaster@clinique.example recrutement@clinique.example nom@example.com 8f14e45fceea167a5a36dedd4bea2543@clinique.example</p>
    <p>vraie@clinique.example</p>`;
  assert.deepEqual(emailsIn(html), ["vraie@clinique.example"]);
});
test("harvest: an address hidden by an anti-robot protection is left alone", () => {
  const html = `<a href="/cdn-cgi/l/email-protection#f1929e9f85909285b1929d989f9880849cdf9489909c819d94"><span class="__cf_email__" data-cfemail="f1929e9f85909285b1929d989f9880849cdf9489909c819d94">[email&#160;protected]</span></a>`;
  assert.deepEqual(emailsIn(html), []);
});
test("harvest: the desk address of the clinic's own domain comes first", () => {
  const all = ["dr.martin@clinique-parc.example", "contact@clinique-parc.example", "quelquun@gmail.com"];
  assert.equal(pickEmail(all, "https://www.clinique-parc.example/accueil"), "contact@clinique-parc.example");
  assert.equal(pickEmail(["dr.martin@clinique-parc.example"], "clinique-parc.example"), "dr.martin@clinique-parc.example");
  assert.equal(pickEmail(["cabinet.vet.lyon@gmail.com"], "https://clinique-parc.example"), "cabinet.vet.lyon@gmail.com");
  assert.equal(pickEmail(["a@gmail.com", "b@autre-site.example"], "https://clinique-parc.example"), null, "an address of another site is not the clinic's");
  assert.equal(pickEmail(["info@groupe.example"], "https://lyon.groupe.example"), "info@groupe.example", "the group's domain is the clinic's");
});
test("harvest: where only impersonal addresses may be written to, a person's address is never kept", () => {
  assert.equal(pickEmail(["dr.janssens@praktijk.example"], "https://praktijk.example", { genericOnly: true }), null);
  assert.equal(pickEmail(["cabinet.dupont@gmail.com"], "https://praktijk.example", { genericOnly: true }), null);
  assert.equal(pickEmail(["dr.janssens@praktijk.example", "onthaal@praktijk.example"], "https://praktijk.example", { genericOnly: true }), "onthaal@praktijk.example");
  assert.ok(isGeneric("info@x.example") && isGeneric("geral@x.example") && isGeneric("praxis@x.example") && !isGeneric("marie.dupont@x.example"));
});
test("harvest: the pages worth a second look are the site's own contact pages", () => {
  const html = `<a href="/contact">Nous écrire</a><a href="https://facebook.example/clinique">Contact Facebook</a><a href="mailto:a@b.example">Contact</a><a href="/equipe">L'équipe</a><a href="mentions-legales.html">Mentions</a><a href="/impressum">Impressum</a>`;
  assert.deepEqual(contactLinks(html, "https://www.clinique-parc.example/"), ["https://www.clinique-parc.example/contact", "https://www.clinique-parc.example/mentions-legales.html"]);
  assert.equal(hostOf("WWW.Clinique-Parc.example/x"), "clinique-parc.example");
});
test("harvest: robots.txt is obeyed, the longest rule wins, our own group first", () => {
  assert.equal(robotsAllows("User-agent: *\nDisallow: /", "/"), false);
  assert.equal(robotsAllows("User-agent: *\nDisallow: /admin\nAllow: /", "/contact"), true);
  assert.equal(robotsAllows("User-agent: *\nDisallow: /contact", "/contact/"), false);
  assert.equal(robotsAllows("User-agent: *\nDisallow: /\nAllow: /contact$", "/contact"), true);
  assert.equal(robotsAllows("User-agent: *\nAllow: /\n\nUser-agent: TelevetBot\nDisallow: /", "/"), false);
  assert.equal(robotsAllows("User-agent: Googlebot\nUser-agent: *\nDisallow: /priv*e/", "/privee/x"), false);
  assert.equal(robotsAllows("User-agent: Googlebot\nDisallow: /", "/"), true, "a rule for another robot is not ours");
  assert.equal(robotsAllows("", "/"), true);
});
test("harvest: home visits and telemedicine are read from the name and the page, not from a shop's delivery", () => {
  assert.deepEqual(serviceTags("Vétérinaire à domicile Lyon"), ["domicilio"]);
  assert.deepEqual(serviceTags("Clinique du Parc", "<p>Nous proposons des consultations à domicile et la téléconsultation.</p>"), ["domicilio", "telemedicina"]);
  assert.deepEqual(serviceTags("Clínica do Tejo", "Atendimento ao domicílio em Lisboa"), ["domicilio"]);
  assert.deepEqual(serviceTags("Tierarztpraxis Spree", "Wir bieten Hausbesuche und eine Videosprechstunde an"), ["domicilio", "telemedicina"]);
  assert.deepEqual(serviceTags("Dierenartspraktijk Schelde", "Dierenarts aan huis in Antwerpen"), ["domicilio"]);
  assert.deepEqual(serviceTags("Clinique du Parc", "Livraison à domicile de croquettes. <script>var t='téléconsultation'</script>"), []);
});

import { readSite, type Page } from "../src/lib/contact-harvest";
import { CRM_COLLECT, cleanCollected } from "../src/lib/crm-collect";
const site = (pages: Record<string, string | number>) => {
  const asked: string[] = [];
  const get = async (url: string): Promise<Page> => { asked.push(url); const p = pages[url]; return typeof p === "string" ? { ok: true, status: 200, text: p, url } : { ok: false, status: p ?? 404, text: "", url }; };
  return { get, asked };
};
test("harvest: a site is read robots first, home page next, a contact page only when needed", async () => {
  const a = site({ "https://clinique-parc.example/robots.txt": "User-agent: *\nDisallow: /admin", "https://clinique-parc.example/": `<a href="/contact">Contact</a> Consultations à domicile`, "https://clinique-parc.example/contact": `<a href="mailto:accueil@clinique-parc.example">x</a>` });
  assert.deepEqual(await readSite("clinique-parc.example", "Clinique du Parc", a.get), { email: "accueil@clinique-parc.example", tags: ["domicilio"], pages: 2, blocked: false });
  assert.deepEqual(a.asked, ["https://clinique-parc.example/robots.txt", "https://clinique-parc.example/", "https://clinique-parc.example/contact"]);
  const b = site({ "https://b.example/": `info@b.example <a href="/contact">Contact</a>` });
  assert.equal((await readSite("https://b.example/", "B", b.get)).email, "info@b.example");
  assert.deepEqual(b.asked, ["https://b.example/robots.txt", "https://b.example/"], "no robots.txt = allowed; the address is on the home page: no second page");
});
test("harvest: a site closed to robots, or whose robots.txt fails, is not read at all", async () => {
  const closed = site({ "https://c.example/robots.txt": "User-agent: *\nDisallow: /", "https://c.example/": "info@c.example" });
  assert.deepEqual(await readSite("https://c.example", "C", closed.get), { email: null, tags: [], pages: 0, blocked: true });
  assert.deepEqual(closed.asked, ["https://c.example/robots.txt"]);
  const down = site({ "https://d.example/robots.txt": 503, "https://d.example/": "info@d.example" });
  assert.equal((await readSite("https://d.example", "D", down.get)).blocked, true);
  const page = site({ "https://e.example/robots.txt": "User-agent: *\nDisallow: /contact", "https://e.example/": `<a href="/contact">Contact</a>`, "https://e.example/contact": "info@e.example" });
  assert.equal((await readSite("https://e.example", "E", page.get)).email, null, "the contact page is closed to robots");
});
test("harvest: only public host names are read, and the robots file is asked once per site", async () => {
  for (const bad of ["http://127.0.0.1/", "http://localhost/", "http://169.254.169.254/latest", "ftp://x.example/", "javascript:alert(1)", "http://intranet/"]) {
    const s = site({});
    assert.deepEqual(await readSite(bad, "X", s.get), { email: null, tags: [], pages: 0, blocked: false }); assert.deepEqual(s.asked, [], bad);
  }
  const g = site({ "https://groupe.example/robots.txt": "", "https://groupe.example/lyon": "lyon@groupe.example", "https://groupe.example/paris": "paris@groupe.example" });
  const robots = new Map<string, string | null>();
  await readSite("https://groupe.example/lyon", "Lyon", g.get, { robots }); await readSite("https://groupe.example/paris", "Paris", g.get, { robots });
  assert.equal(g.asked.filter((u) => u.endsWith("/robots.txt")).length, 1);
});
test("collection: Germany, Austria and Poland stay out; Belgium keeps impersonal addresses only", () => {
  for (const cc of ["DE", "AT", "PL"]) assert.equal(CRM_COLLECT[cc], undefined, `${cc}: a first e-mail needs consent`);
  assert.deepEqual(cleanCollected([{ email: "info@x.example" }], "DE"), []);
  const be = cleanCollected([{ email: "Onthaal@Praktijk.example", organization: " Praktijk <b>Schelde</b> ", tags: ["clinica", "sito", "vip", "domicilio"] }, { email: "jan.peeters@praktijk.example" }, { email: "info@gmail.com" }, { email: "not an email" }, { email: "onthaal@praktijk.example" }], "BE");
  assert.deepEqual(be, [{ email: "onthaal@praktijk.example", organization: "Praktijk b Schelde /b", city: undefined, phone: undefined, country: "BE", tags: ["clinica", "sito", "domicilio"] }]);
  assert.equal(cleanCollected([{ email: "dr.martin@clinique.example" }, { email: "cabinet@gmail.com" }], "FR").length, 2);
  assert.equal(cleanCollected(Array.from({ length: 900 }, (_, i) => ({ email: `c${i}@x.example` })), "PT").length, 500);
  assert.deepEqual(cleanCollected("nope", "FR"), []);
});
