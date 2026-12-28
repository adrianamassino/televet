import { test } from "node:test";
import assert from "node:assert/strict";
import { detectIntent, matchArticles, scriptedTurn } from "../src/lib/chat-script";

const posts = [
  { slug: "pourquoi-mon-chien-vomit-causes-solutions", title: "Pourquoi mon chien vomit ? Causes et solutions" },
  { slug: "pourquoi-mon-chat-se-gratte", title: "Pourquoi mon chat se gratte ?" },
  { slug: "consultation-veterinaires-a-domicile-urgences", title: "Consultation vétérinaire à domicile : tout savoir" },
];

test("scripted assistant: intents in several languages", () => {
  assert.equal(detectIntent("Mon chien a des convulsions"), "emergency");
  assert.equal(detectIntent("Je suis vétérinaire, comment m'inscrire ?"), "vet");
  assert.equal(detectIntent("Vorrei un veterinario a domicilio"), "home");
  assert.equal(detectIntent("Can I talk to a vet online?"), "video");
  assert.equal(detectIntent("¿Cuánto cuesta una consulta?"), "price");
  assert.equal(detectIntent("Ich möchte meinen Termin stornieren"), "account");
  assert.equal(detectIntent("Bonjour"), "hello");
  assert.equal(detectIntent("mon chat se gratte beaucoup"), "health");
  assert.equal(detectIntent("et pour l'agenda ?", "vet"), "vet");
});

test("scripted assistant: a health question gets articles and a vet, never an assessment", () => {
  const { turn, articles } = scriptedTurn("mon chien vomit depuis ce matin", "fr", "unknown", posts);
  assert.equal(articles[0]?.slug, "pourquoi-mon-chien-vomit-causes-solutions");
  assert.ok(turn.cta.includes("book_video"));
  assert.match(turn.reply, /assistant automatique/);
  assert.equal(turn.audience, "owner");
  const none = scriptedTurn("mon perroquet perd ses plumes", "fr", "unknown", posts);
  assert.equal(none.articles.length, 0);
  assert.ok(none.turn.cta.includes("blog"));
});

test("scripted assistant: common words alone never pick an article", () => {
  assert.deepEqual(matchArticles("mon chien", posts), []);
  assert.deepEqual(matchArticles("pourquoi mon chat", posts), []);
});

test("scripted assistant: no amount, no drug, no phone number in any prepared text; eight languages", () => {
  for (const lang of ["fr", "it", "en", "es", "pt", "de", "nl", "pl"]) {
    for (const q of ["convulsions seizure convulsioni", "je suis vétérinaire", "domicile home visit", "video online", "clinique clinic", "prix price", "annuler cancel", "bonjour", "zzz qqq"]) {
      const { turn } = scriptedTurn(q, lang, "unknown", []);
      assert.ok(turn.reply.length > 40, `${lang}: ${q}`);
      assert.doesNotMatch(turn.reply, /\d|€|\$|https?:/, `${lang}: ${q}`);
    }
  }
  assert.notEqual(scriptedTurn("bonjour", "de", "unknown", []).turn.reply, scriptedTurn("bonjour", "en", "unknown", []).turn.reply);
  assert.doesNotMatch(scriptedTurn("bonjour", "de", "unknown", []).turn.reply, /\b(du|dein|dich)\b/i);
  assert.doesNotMatch(scriptedTurn("hallo", "nl", "unknown", []).turn.reply, /\b(je|jij|jouw)\b/i);
});

test("scripted assistant: the chat route does not call the AI unless CHAT_MODE=ai", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync("src/app/api/chat/route.ts", "utf8");
  assert.match(src, /process\.env\.CHAT_MODE === "ai"/);
  assert.ok(src.indexOf("askClaude(") > src.indexOf('process.env.CHAT_MODE === "ai"'));
});
