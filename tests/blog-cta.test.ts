import { test } from "node:test";
import assert from "node:assert/strict";
import { linkButtons, withCtas } from "../src/lib/blog-cta";

const base = "/fr/fr";
test("articles: the label of an old button left alone on a line becomes a booking block", () => {
  const html = withCtas("Un paragraphe qui finit par un point.\n\nTéléconseil vétérinaire\n\n## Suite\n\nTexte.", "fr", base);
  assert.match(html, /class="post-cta"/); assert.match(html, /href="\/fr\/fr\/teleconsultation-veterinaire"/);
  assert.doesNotMatch(html, /^Téléconseil vétérinaire$/m, "the bare label is gone");
});
test("articles: a link cut over several lines, and a link alone on its line, become buttons; the first and last are full blocks", () => {
  const md = "Intro.\n\n[\n\nTéléconseil vétérinaire\n\n](/fr/fr/teleconsultation-veterinaire)\n\nMilieu.\n\n**→** [**Vétérinaire à domicile**](/fr/fr/veterinaire-a-domicile)\n\nEncore.\n\n[Prendre rendez-vous](/fr/fr/teleconsultation-veterinaire)\n";
  const html = withCtas(md, "fr", base);
  assert.equal((html.match(/class="post-cta"/g) ?? []).length, 2); assert.equal((html.match(/class="post-cta-line"/g) ?? []).length, 1);
  assert.match(html, /data-kind="home"|post-cta-line"><a class="btn"[^>]*veterinaire-a-domicile/);
  assert.doesNotMatch(html, /\]\(\//, "no loose end of a link is left");
});
test("articles: a cell of a table that lost its grid is not taken for a button, and a link inside a sentence stays in its sentence", () => {
  const cells = "Signe observé\n\nTéléconseil vétérinaire\n\nAction";
  const t = withCtas(`${cells}\n\nUne phrase entière.\n\n[Prendre rendez-vous](/fr/fr/teleconsultation-veterinaire)`, "fr", base);
  assert.equal((t.match(/<aside/g) ?? []).length, 1, "only the real link became a block"); assert.ok(t.includes(cells), "the cells are untouched");
  const s = "Si le doute persiste, vous pouvez [prendre rendez-vous](/fr/fr/teleconsultation-veterinaire) avec un vétérinaire.";
  assert.ok(withCtas(`${s}\n\n[Prendre rendez-vous](/fr/fr/teleconsultation-veterinaire)`, "fr", base).includes(s));
});
test("articles: an article with no call at all ends with one, in each language, with no amount typed by hand", () => {
  for (const lang of ["fr", "it", "en", "es", "pl", "pt", "de", "nl"]) {
    const html = withCtas("Un texte sans rien.", lang, `/${lang}/xx`);
    assert.equal((html.match(/class="post-cta"/g) ?? []).length, 1, lang);
    assert.doesNotMatch(html, /\d+\s?(€|EUR|zł|£|\$)/, `${lang}: no price in the standard texts`);
    assert.doesNotMatch(html, /diagnos|ordonnance|prescri|ricetta|receta|rezept|recept/i, `${lang}: no promise of a diagnosis or a prescription`);
  }
});
test("articles: a call written as a bold link inside a sentence is shown as a small button, blog links are left alone", () => {
  assert.match(linkButtons('<p>Texte <a href="/fr/fr/veterinaire-a-domicile"><strong>→ Vétérinaire à domicile</strong></a></p>'), /class="post-link-btn"[^>]*><strong>Vétérinaire/);
  const blog = '<a href="/fr/fr/blog/x"><strong>Lire</strong></a>'; assert.equal(linkButtons(blog), blog);
});
