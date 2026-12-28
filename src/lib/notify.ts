/**
 * Transactional e-mail. Providers are used in this order, each one only if its key is set:
 *   BREVO_API_KEY  → Brevo (free plan: 300 e-mails a day)
 *   RESEND_API_KEY → Resend (free plan: 100 a day) — takes over when Brevo refuses
 * EMAIL_FROM is the sender, e.g. `Televet <no-reply@televet.co>` (the domain must be verified at the provider).
 * Push notifications: see README (Expo).
 */
const FROM_DEFAULT = "Televet <no-reply@televet.co>";
/** "Name <a@b.c>" or "a@b.c" → { name, email } */
export function parseFrom(from: string): { name?: string; email: string } {
  const m = from.match(/^\s*(.*?)\s*<([^<>\s]+@[^<>\s]+)>\s*$/);
  return m ? { ...(m[1] ? { name: m[1].replace(/^"|"$/g, "") } : {}), email: m[2] } : { email: from.trim() };
}

/** threadOf: the Message-ID of the e-mail this one answers, so that the answer shows in the same conversation in the reader's mailbox. */
export type MailOpts = { replyTo?: string; unsubscribeUrl?: string; threadOf?: string };
/** A Message-ID as it may be put in a header: "<…@…>" on one line, or nothing. */
export const messageIdHeader = (v?: string | null): string | null => { const m = /^\s*<?([^\s<>]{3,300}@[^\s<>]{1,255})>?\s*$/.exec(v ?? ""); return m ? `<${m[1]}>` : null; };
export const extraHeaders = (o?: MailOpts): Record<string, string> | undefined => {
  const thread = messageIdHeader(o?.threadOf);
  const h: Record<string, string> = { ...(o?.unsubscribeUrl ? { "List-Unsubscribe": `<${o.unsubscribeUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : {}), ...(thread ? { "In-Reply-To": thread, References: thread } : {}) };
  return Object.keys(h).length ? h : undefined;
};
const extra = extraHeaders;
const viaBrevo = (key: string, from: string, to: string, subject: string, html: string, o?: MailOpts) =>
  fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: parseFrom(from), to: [{ email: to }], subject, htmlContent: html, ...(o?.replyTo ? { replyTo: { email: o.replyTo } } : {}), ...(extra(o) ? { headers: extra(o) } : {}) }),
  });
const viaResend = (key: string, from: string, to: string, subject: string, html: string, o?: MailOpts) =>
  fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to, subject, html, ...(o?.replyTo ? { reply_to: o.replyTo } : {}), ...(extra(o) ? { headers: extra(o) } : {}) }),
  });

/**
 * Sends with the first provider that has a key; when it refuses (daily allowance used up, provider down…)
 * the next one takes over, so two free allowances add up and one outage does not stop the e-mails.
 * Returns true when a provider accepted the e-mail.
 */
export async function sendEmail(to: string, subject: string, html: string, opts?: MailOpts): Promise<boolean> {
  const from = process.env.EMAIL_FROM || FROM_DEFAULT;
  const providers: [string, () => Promise<Response>][] = [];
  if (process.env.BREVO_API_KEY) providers.push(["brevo", () => viaBrevo(process.env.BREVO_API_KEY!, from, to, subject, html, opts)]);
  if (process.env.RESEND_API_KEY) providers.push(["resend", () => viaResend(process.env.RESEND_API_KEY!, from, to, subject, html, opts)]);
  if (!providers.length) { console.warn("[email skipped] no e-mail provider key:", subject); return false; }
  for (const [name, send] of providers) {
    try {
      const res = await send();
      if (res.ok) return true;
      console.error("email failed", name, res.status, (await res.text()).slice(0, 300));
    } catch (e) { console.error("email failed", name, (e as Error).message); }
  }
  return false;
}
