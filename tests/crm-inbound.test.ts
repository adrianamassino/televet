import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { classify, htmlToText, onlyOurLinks, replyText, senderOf, verifyWebhook } from "../src/lib/crm-inbound";

const KEY = Buffer.from("a-test-key-made-for-this-test-only"), SECRET = `whsec_${KEY.toString("base64")}`;
const sign = (id: string, ts: number, body: string, key = KEY) => `v1,${createHmac("sha256", key).update(`${id}.${ts}.${body}`).digest("base64")}`;
test("inbound: a notice is accepted only with the provider's signature, and only while it is fresh", () => {
  const now = Date.UTC(2026, 11, 27, 22, 0, 0), ts = now / 1000, body = '{"type":"email.received","data":{"email_id":"e1"}}';
  const h = { id: "msg_1", timestamp: String(ts), signature: sign("msg_1", ts, body) };
  assert.equal(verifyWebhook(SECRET, h, body, now), true);
  assert.equal(verifyWebhook(SECRET, { ...h, signature: `v1,AAAA ${h.signature}` }, body, now), true, "several signatures while a secret is being replaced");
  assert.equal(verifyWebhook(SECRET, h, body.replace("e1", "e2"), now), false, "the body was changed");
  assert.equal(verifyWebhook(SECRET, { ...h, id: "msg_2" }, body, now), false);
  assert.equal(verifyWebhook(SECRET, { ...h, signature: sign("msg_1", ts, body, Buffer.from("another-key")) }, body, now), false, "signed with another secret");
  assert.equal(verifyWebhook(SECRET, h, body, now + 6 * 60_000), false, "replayed six minutes later");
  assert.equal(verifyWebhook(SECRET, { ...h, signature: h.signature.replace("v1,", "v2,") }, body, now), false);
  for (const missing of [{ ...h, id: null }, { ...h, timestamp: null }, { ...h, signature: null }, { ...h, timestamp: "soon" }]) assert.equal(verifyWebhook(SECRET, missing, body, now), false);
  assert.equal(verifyWebhook(undefined, h, body, now), false, "no secret configured: nothing is accepted");
  assert.equal(verifyWebhook("", h, body, now), false);
});
test("inbound: who wrote", () => {
  assert.deepEqual(senderOf("Dr Claire Morel <Cabinet@Exemple.FR>"), { email: "cabinet@exemple.fr", name: "Dr Claire Morel" });
  assert.deepEqual(senderOf('"Cabinet du Parc" <contact@parc.example>'), { email: "contact@parc.example", name: "Cabinet du Parc" });
  assert.deepEqual(senderOf(" contact@parc.example "), { email: "contact@parc.example", name: null });
  assert.deepEqual(senderOf("contact@parc.example <contact@parc.example>"), { email: "contact@parc.example", name: null });
});
test("inbound: the new text of a reply, without the history quoted under it", () => {
  assert.equal(replyText("Bonjour,\nOui, cela m'intéresse. Pouvez-vous m'appeler ?\n\nLe lun. 28 déc. 2026 à 09:12, Televet <info@televet.co> a écrit :\n> Bonjour Dr Martin,\n> Nous proposons…"), "Bonjour,\nOui, cela m'intéresse. Pouvez-vous m'appeler ?");
  assert.equal(replyText("Grazie, ci penso.\r\n\r\nIl giorno lun 28 dic 2026 alle ore 09:12 Televet <info@televet.co>\r\nha scritto:\r\n> Buongiorno"), "Grazie, ci penso.");
  assert.equal(replyText("Sounds good.\n\nOn Mon, Dec 28, 2026 at 9:12 AM Televet <info@televet.co> wrote:\n> Hello"), "Sounds good.");
  assert.equal(replyText("Vielen Dank, kein Interesse.\n\nAm 28.12.2026 um 09:12 schrieb Televet:\n> Guten Tag"), "Vielen Dank, kein Interesse.");
  assert.equal(replyText("Obrigado!\n\nEm seg., 28 de dez. de 2026 às 09:12, Televet <info@televet.co> escreveu:\n> Olá"), "Obrigado!");
  assert.equal(replyText("Prima.\n\nOp ma 28 dec 2026 om 09:12 schreef Televet <info@televet.co>:\n> Goedendag"), "Prima.");
  assert.equal(replyText("Merci.\n\n-----Message d'origine-----\nDe : Televet\nEnvoyé : lundi"), "Merci.");
  assert.equal(replyText("D'accord.\n\nDe : Televet <info@televet.co>\nEnvoyé : lundi 28 décembre 2026 09:12\nÀ : Cabinet\nObjet : Televet"), "D'accord.");
  assert.equal(replyText("> Souhaitez-vous essayer ?\nOui, avec plaisir.\n> Cordialement"), "Oui, avec plaisir.", "an answer written under the quote is kept");
  assert.equal(replyText("Bonjour, je suis vétérinaire à Lyon et je voudrais m'inscrire."), "Bonjour, je suis vétérinaire à Lyon et je voudrais m'inscrire.");
  const said = "On Monday you wrote that the price is set by the vet. Is that right?\nLe prix, vous l'avez écrit : c'est le vétérinaire qui le fixe ?";
  assert.equal(replyText(said), said, "a sentence that merely says «you wrote» is not the start of a quote");
  assert.equal(replyText("x".repeat(9000)).length, 6000);
  assert.equal(htmlToText("<div>Bonjour,<br>Oui&nbsp;!</div><style>p{color:red}</style><p>Dr&amp;Mme</p>"), "Bonjour,\nOui !\nDr&Mme");
});
test("inbound: a request to stop, an absence message and a delivery failure are told apart from a real reply", () => {
  const from = "Dr Martin <dr@clinique.example>";
  assert.equal(classify({ from, subject: "Re: Televet", text: "Bonjour, oui cela m'intéresse." }), "reply");
  for (const text of ["Merci de me désinscrire.", "STOP", "Please remove me from your list", "Non voglio più ricevere queste email", "Quiero darme de baja", "Bitte abmelden", "Graag uitschrijven", "Não quero receber mais e-mails", "Proszę mnie wypisać"])
    assert.equal(classify({ from, subject: "Re: Televet", text }), "unsubscribe", text);
  assert.equal(classify({ from, subject: "Re: Televet", text: "Je ne veux pas arrêter, au contraire : appelez-moi.\n\nLe 28 déc., Televet a écrit :\n> Pour ne plus rien recevoir : se désinscrire" }), "reply", "our own footer, quoted under the reply, is not a request");
  for (const subject of ["Réponse automatique : Televet", "Automatic reply: Televet", "Out of office", "Risposta automatica", "Abwesenheitsnotiz", "Respuesta automática: Televet", "Afwezig: Televet"])
    assert.equal(classify({ from, subject, text: "Je suis absent jusqu'au 4 janvier." }), "auto", subject);
  assert.equal(classify({ from, subject: "Re: Televet", text: "Absent", headers: { "Auto-Submitted": "auto-replied" } }), "auto");
  assert.equal(classify({ from, subject: "Re: Televet", text: "Bonjour", headers: { "Auto-Submitted": "no" } }), "reply");
  assert.equal(classify({ from: "Mail Delivery Subsystem <mailer-daemon@googlemail.com>", subject: "Delivery Status Notification (Failure)", text: "Address not found" }), "bounce");
  assert.equal(classify({ from, subject: "Undeliverable: Televet", text: "…" }), "bounce");
});
test("inbound: a draft keeps the site's own links only", () => {
  assert.equal(onlyOurLinks("Inscrivez-vous sur https://televet.co/fr/fr/pro ou https://evil.example/login maintenant."), "Inscrivez-vous sur https://televet.co/fr/fr/pro ou maintenant.");
  assert.equal(onlyOurLinks("Voir http://televet.co.evil.example/x et https://app.televet.co/y."), "Voir et https://app.televet.co/y.");
  assert.equal(onlyOurLinks("Votre profil se crée ici : https://televet.co/fr/fr/pro/inscription\nUne question ? Écrivez-nous !"), "Votre profil se crée ici : https://televet.co/fr/fr/pro/inscription\nUne question ? Écrivez-nous !", "nothing else in the text is touched: French keeps its space before « : » and « ? »");
  assert.equal(onlyOurLinks("Rendez-vous sur https://evil.example/a .\nMerci"), "Rendez-vous sur.\nMerci"); assert.equal(onlyOurLinks("Lien : https://evil.example/a"), "Lien :");
  assert.equal(onlyOurLinks("Écrivez à paiement@evil.example ou à info@televet.co, merci."), "Écrivez à ou à info@televet.co, merci.", "the same for an e-mail address that is not the site's");
});
