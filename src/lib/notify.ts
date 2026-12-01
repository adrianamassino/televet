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

const viaBrevo = (key: string, from: string, to: string, subject: string, html: string) =>
  fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": key, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: parseFrom(from), to: [{ email: to }], subject, htmlContent: html }),
  });
const viaResend = (key: string, from: string, to: string, subject: string, html: string) =>
  fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to, subject, html }),
  });

/**
 * Sends with the first provider that has a key; when it refuses (daily allowance used up, provider down…)
 * the next one takes over, so two free allowances add up and one outage does not stop the e-mails.
 */
export async function sendEmail(to: string, subject: string, html: string) {
  const from = process.env.EMAIL_FROM || FROM_DEFAULT;
  const providers: [string, () => Promise<Response>][] = [];
  if (process.env.BREVO_API_KEY) providers.push(["brevo", () => viaBrevo(process.env.BREVO_API_KEY!, from, to, subject, html)]);
  if (process.env.RESEND_API_KEY) providers.push(["resend", () => viaResend(process.env.RESEND_API_KEY!, from, to, subject, html)]);
  if (!providers.length) { console.warn("[email skipped] no e-mail provider key:", subject); return; }
  for (const [name, send] of providers) {
    try {
      const res = await send();
      if (res.ok) return;
      console.error("email failed", name, res.status, (await res.text()).slice(0, 300));
    } catch (e) { console.error("email failed", name, (e as Error).message); }
  }
}
