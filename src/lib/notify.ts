/**
 * Transactional e-mail. Provider chosen by the key that is set:
 *   BREVO_API_KEY  → Brevo (free plan: 300 e-mails a day)
 *   RESEND_API_KEY → Resend
 * EMAIL_FROM is the sender, e.g. `Televet <no-reply@televet.co>` (the domain must be verified at the provider).
 * Push notifications: see README (Expo).
 */
const FROM_DEFAULT = "Televet <no-reply@televet.co>";
/** "Name <a@b.c>" or "a@b.c" → { name, email } */
export function parseFrom(from: string): { name?: string; email: string } {
  const m = from.match(/^\s*(.*?)\s*<([^<>\s]+@[^<>\s]+)>\s*$/);
  return m ? { ...(m[1] ? { name: m[1].replace(/^"|"$/g, "") } : {}), email: m[2] } : { email: from.trim() };
}

export async function sendEmail(to: string, subject: string, html: string) {
  const from = process.env.EMAIL_FROM || FROM_DEFAULT;
  const brevo = process.env.BREVO_API_KEY, resend = process.env.RESEND_API_KEY;
  if (!brevo && !resend) { console.warn("[email skipped] no e-mail provider key:", subject); return; }
  const res = brevo
    ? await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": brevo, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ sender: parseFrom(from), to: [{ email: to }], subject, htmlContent: html }),
      })
    : await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${resend}`, "content-type": "application/json" },
        body: JSON.stringify({ from, to, subject, html }),
      });
  if (!res.ok) console.error("email failed", brevo ? "brevo" : "resend", res.status, await res.text());
}
