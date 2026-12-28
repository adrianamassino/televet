/**
 * Replies to the team's e-mails, kept next to the contact (table crm_messages).
 * An e-mail that arrives is text written by an outside person: it is stored and shown, never obeyed. The assistant only
 * prepares a draft; a reply leaves when a member of the team sends it from the admin.
 * This file holds the parts that need no database: checking that a notice really comes from the e-mail provider,
 * keeping the new text of a reply without the quoted history, and telling a reply from an automatic message.
 */
import { createHmac, timingSafeEqual } from "crypto";

/**
 * The provider (Resend) signs each notice with the scheme of Svix: HMAC-SHA256 of "id.timestamp.body" with the secret
 * that follows "whsec_", base64. The header may carry several signatures (while a secret is being replaced).
 * A notice older or newer than five minutes is refused: a copied one cannot be replayed later.
 */
export function verifyWebhook(secret: string | undefined, h: { id: string | null; timestamp: string | null; signature: string | null }, body: string, now = Date.now()): boolean {
  if (!secret || !h.id || !h.timestamp || !h.signature) return false;
  const ts = Number(h.timestamp);
  if (!Number.isFinite(ts) || Math.abs(now / 1000 - ts) > 300) return false;
  let key: Buffer; try { key = Buffer.from(secret.replace(/^whsec_/, ""), "base64"); } catch { return false; }
  if (!key.length) return false;
  const expected = createHmac("sha256", key).update(`${h.id}.${h.timestamp}.${body}`).digest();
  return h.signature.split(/\s+/).some((part) => {
    const [version, sig] = part.split(",");
    if (version !== "v1" || !sig) return false;
    const got = Buffer.from(sig, "base64");
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
}

/** "Dr Martin <dr@x.fr>" or "dr@x.fr" → the address (lower case) and the name, when there is one. */
export function senderOf(from: string): { email: string; name: string | null } {
  const m = from.match(/^\s*(.*?)\s*<([^<>\s]+@[^<>\s]+)>\s*$/);
  const email = (m ? m[2] : from).trim().toLowerCase(), name = m?.[1].replace(/^["']|["']$/g, "").trim() || null;
  return { email, name: name && name.toLowerCase() !== email ? name.slice(0, 120) : null };
}

/** An HTML e-mail as plain text (used only when the e-mail has no text part). */
export function htmlToText(html: string): string {
  return html.replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, " ").replace(/<br\s*\/?>|<\/(p|div|li|tr|h[1-6])>/gi, "\n").replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

const WROTE = "wrote|a écrit|ha scritto|escribió|escreveu|schrieb|schreef|napisał\\(a\\)|napisał|napisała|pisze";
/** Where the quoted history starts, in the languages the team writes in. */
const QUOTE_STARTS: RegExp[] = [
  new RegExp(`^.{0,6}(On|Le|Il|El|Em|Am|Op|W dniu|Dnia)\\b[^\\n]{4,200}(\\n[^\\n]{0,120})?(${WROTE})(\\s*:?|[^\\n\\p{L}][^\\n]{0,80}:)\\s*$`, "imu"), // "… a écrit :" or, in German, "… schrieb Televet:"
  /^-{2,}\s*(Original Message|Message d'origine|Message original|Messaggio originale|Mensaje original|Mensagem original|Ursprüngliche Nachricht|Oorspronkelijk bericht|Wiadomość oryginalna|Forwarded message|Message transféré)\s*-{0,}/im,
  /^(From|De|Da|Von|Van|Od)\s*:\s*[^\n]*@[^\n]*\n(?:[^\n]*\n){0,3}?(Sent|Date|Envoyé|Inviato|Data|Enviado|Fecha|Gesendet|Datum|Verzonden|Wysłano)\s*:/im,
  /^_{10,}\s*$/m,
  /^>+ ?\S/m,
];
/**
 * The new text of a reply: what stands before the quoted history. When someone wrote under the quote instead, the
 * quoted lines are dropped and the rest is kept. Capped, so one huge e-mail cannot fill the table.
 */
export function replyText(text: string, max = 6000): string {
  const t = text.replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ");
  let cut = t.length;
  for (const re of QUOTE_STARTS) { const m = re.exec(t); if (m && m.index < cut) cut = m.index; }
  let out = t.slice(0, cut).trim();
  if (out.length < 2) out = t.split("\n").filter((l) => !/^\s*>/.test(l) && !QUOTE_STARTS[0].test(l)).join("\n").trim();
  return out.replace(/\n{3,}/g, "\n\n").slice(0, max);
}

export type InboundKind = "reply" | "auto" | "bounce" | "unsubscribe";
const AUTO_SUBJECT = /^\s*(auto(matic)?[ -]?(reply|response)|automatic reply|out of (the )?office|réponse automatique|absence|absent|risposta automatica|fuori sede|fuori ufficio|respuesta automática|fuera de (la )?oficina|resposta automática|ausência|abwesenheit|automatische antwort|abwesenheitsnotiz|afwezig|automatisch antwoord|autoodpowied|nieobecno)/i;
const BOUNCE_SUBJECT = /undeliver|delivery status notification|delivery (has )?failed|failure notice|returned mail|mail delivery (failed|subsystem)|non remis|message non distribu|non recapitat|mancata consegna|no entregado|no se pudo entregar|não entregue|unzustellbar|nicht zugestellt|niet afgeleverd|niedostarcz/i;
const STOP_WORDS = /\b(unsubscribe|remove me|take me off|stop (e-?mailing|sending|writing)|do not (contact|e-?mail)|d[ée]sinscri|d[ée]sabonn|ne plus (me )?(recevoir|contacter|écrire)|plus de (mails?|messages?)|disiscriv|cancellatemi|cancellami|rimuov|non (voglio|desidero) (più )?ricever|non (scrivetemi|contattatemi)|darme de baja|dar(me)? de baja|no (quiero|deseo) recibir|no me (escriban|contacten)|cancelar (a )?(subscri|inscri)|remov(er|a)[- ]me|não (quero|desejo) receber|abmelden|austragen|keine (weiteren )?(e-?mails?|nachrichten|werbung)|uitschrijven|afmelden|geen (e-?mails?|berichten) meer|wypisa|nie chc[eę] otrzymywa)/i;
/**
 * What kind of message arrived: an automatic answer (absence), a delivery failure, a request to stop, or a real reply.
 * Decided by fixed rules, not by the assistant: a request to stop must work even when no assistant is configured.
 */
export function classify(m: { from: string; subject?: string | null; text?: string | null; headers?: Record<string, string> | null }): InboundKind {
  const h: Record<string, string> = {}; for (const [k, v] of Object.entries(m.headers ?? {})) h[k.toLowerCase()] = String(v).toLowerCase();
  const subject = m.subject ?? "", local = senderOf(m.from).email.split("@")[0];
  if (/^(mailer-daemon|postmaster|bounces?|mail-daemon)$/.test(local) || BOUNCE_SUBJECT.test(subject) || /delivery-status/.test(h["content-type"] ?? "")) return "bounce";
  if ((h["auto-submitted"] && h["auto-submitted"] !== "no") || h["x-autoreply"] || h["x-autorespond"] || /auto_reply|auto-reply/.test(h["precedence"] ?? "") || AUTO_SUBJECT.test(subject)) return "auto";
  const body = replyText(m.text ?? "");
  if (/^\s*stop\s*[.!]?\s*$/i.test(body) || STOP_WORDS.test(`${subject}\n${body.slice(0, 400)}`)) return "unsubscribe";
  return "reply";
}

/**
 * Addresses a draft may keep: the site's own links and e-mail addresses. Any other link or e-mail address written by
 * the assistant is removed before a person sees the draft. Only the place where an address stood is tidied: the rest
 * of the text keeps its spaces (in French a space stands before a colon or a question mark).
 */
export function onlyOurLinks(text: string): string {
  const GONE = "\u0000";
  return text.replace(/\u0000/g, "").replace(/\bhttps?:\/\/[^\s<>()"']+/gi, (u) => { try { const host = new URL(u).hostname.toLowerCase(); return host === "televet.co" || host.endsWith(".televet.co") ? u : GONE; } catch { return GONE; } })
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, (e) => (/@televet\.co$/i.test(e) ? e : GONE))
    .replace(/[ \t]*\u0000[ \t]*(?=[.,;:!?])/g, "").replace(/[ \t]*\u0000[ \t]*/g, " ").replace(/[ \t]+$/gm, "");
}
