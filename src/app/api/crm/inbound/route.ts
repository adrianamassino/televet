import { adminClient } from "@/lib/supabase";
import { verifyWebhook } from "@/lib/crm-inbound";
import { fetchReceived, providerEvent, recordInbound } from "@/lib/crm-replies";

export const dynamic = "force-dynamic";
const MAX_BODY = 512_000;

/**
 * POST /api/crm/inbound — the e-mail provider (Resend) announces here that an e-mail arrived for the team, or that one
 * of ours could not be delivered or was marked as spam. Nothing is read before the signature of the notice is
 * checked with RESEND_WEBHOOK_SECRET; without that secret the address answers 503 and stores nothing.
 * The notice of an arrival carries no text: the e-mail is read at the provider with the site's own key, stored next to
 * its contact, and waits in the admin (/admin/crm, «Risposte»). Nothing is sent from here.
 * 200 also for what is ignored (the provider would send it again otherwise); 500 only when a retry can help.
 */
export async function POST(req: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) return new Response("not configured", { status: 503 });
  const body = await req.text();
  if (body.length > MAX_BODY) return new Response("too large", { status: 413 });
  if (!verifyWebhook(secret, { id: req.headers.get("svix-id"), timestamp: req.headers.get("svix-timestamp"), signature: req.headers.get("svix-signature") }, body)) return new Response("bad signature", { status: 401 });
  let ev: { type?: unknown; data?: Record<string, unknown> | null };
  try { ev = JSON.parse(body); } catch { return new Response("ok"); }
  try {
    const db = adminClient();
    if (ev.type === "email.received") await recordInbound(db, await fetchReceived(String(ev.data?.email_id ?? ""), process.env.RESEND_API_KEY));
    else if (ev.type === "email.bounced" || ev.type === "email.complained") await providerEvent(db, ev.type, ev.data ?? {});
  } catch (e) {
    console.error("crm inbound:", (e as Error).message);   // the reason only: never the text of an e-mail in the logs
    return new Response("retry", { status: 500 });
  }
  return new Response("ok");
}
