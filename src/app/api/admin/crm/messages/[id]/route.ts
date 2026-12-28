import { adminClient, handle, HttpError, json } from "@/lib/supabase";
import { requireStaff } from "@/lib/admin";
import { draftReply, sendReply } from "@/lib/crm-replies";

const WHY: Record<string, [number, string]> = {
  empty: [400, "Scrivi la risposta prima di inviarla"], "too long": [400, "Risposta troppo lunga (massimo 10.000 caratteri)"], "not found": [404, "Messaggio non trovato"],
  unsubscribed: [409, "Questa persona ha chiesto di non ricevere più e-mail: nessuna risposta viene inviata"], "no answer to a delivery failure": [400, "A un avviso di mancata consegna non si risponde"],
  provider: [502, "E-mail non inviata: controlla le chiavi Brevo/Resend su Cloudflare"],
};

/** GET — one e-mail that arrived, with its draft and the other messages exchanged with the same contact. */
export const GET = handle(async (req, { params }) => {
  await requireStaff(req);
  const { id } = await params, db = adminClient();
  const { data: m } = await db.from("crm_messages").select("id, contact_id, direction, kind, from_email, from_name, to_email, subject, body, draft, draft_at, status, handled_by, handled_at, created_at").eq("id", id).maybeSingle();
  if (!m || m.direction !== "in") throw new HttpError(404, "not found");
  const { data: contact } = m.contact_id ? await db.from("crm_contacts").select("id, email, name, organization, phone, country, city, tags, status, source").eq("id", m.contact_id).maybeSingle() : { data: null };
  const { data: thread } = m.contact_id ? await db.from("crm_messages").select("id, direction, kind, subject, body, status, handled_by, created_at").eq("contact_id", m.contact_id).neq("id", id).order("created_at", { ascending: false }).limit(20) : { data: [] };
  return json({ message: m, contact, thread: thread ?? [] });
});

/**
 * POST { action: "draft" } — the assistant prepares (again) a draft; nothing is sent.
 * POST { action: "send", text } — sends the text the team wrote or corrected, in the same conversation.
 * POST { action: "close" | "reopen" } — no answer needed / back among the ones to answer.
 */
export const POST = handle(async (req, { params }) => {
  const staff = await requireStaff(req);
  const { id } = await params, db = adminClient();
  const b = (await req.json().catch(() => ({}))) as { action?: string; text?: string };
  const { data: m } = await db.from("crm_messages").select("id, direction, kind, status").eq("id", id).maybeSingle();
  if (!m || m.direction !== "in") throw new HttpError(404, "Messaggio non trovato");
  if (b.action === "draft") {
    if (!process.env.ANTHROPIC_API_KEY) throw new HttpError(503, "L'assistente non è configurato (manca ANTHROPIC_API_KEY su Cloudflare): puoi scrivere la risposta a mano.");
    if (m.kind !== "reply") throw new HttpError(400, "Nessuna bozza per un messaggio automatico");
    let draft: string | null;
    try { draft = await draftReply(db, id); } catch (e) { throw new HttpError(502, `Bozza non riuscita: ${(e as Error).message.slice(0, 120)}`); }
    if (!draft) throw new HttpError(502, "L'assistente non ha scritto nulla: riprova o scrivi la risposta a mano.");
    return json({ draft });
  }
  if (b.action === "send") {
    try { return json({ ok: true, ...(await sendReply(db, id, String(b.text ?? ""), staff.email ?? "staff")) }); }
    catch (e) { const w = WHY[(e as Error).message]; throw new HttpError(w?.[0] ?? 500, w?.[1] ?? (e as Error).message); }
  }
  if (b.action === "close" || b.action === "reopen") {
    await db.from("crm_messages").update({ status: b.action === "close" ? "closed" : "open", handled_by: staff.email ?? "staff", handled_at: new Date().toISOString() }).eq("id", id);
    return json({ ok: true });
  }
  throw new HttpError(400, "azione sconosciuta");
});
