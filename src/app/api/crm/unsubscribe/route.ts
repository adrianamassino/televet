import { adminClient } from "@/lib/supabase";
import { addEvent } from "@/lib/crm";

const page = (t: string) => new Response(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Televet</title><body style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:12vh auto;padding:0 20px;color:#1f2937;line-height:1.5">${t}</body></html>`, { headers: { "content-type": "text/html; charset=utf-8" } });

async function unsubscribe(req: Request) {
  const t = new URL(req.url).searchParams.get("t") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(t)) return false;
  const db = adminClient();
  const { data: c } = await db.from("crm_contacts").select("id, status").eq("unsub_token", t).maybeSingle();
  if (!c) return false;
  if (c.status !== "unsubscribed") { await db.from("crm_contacts").update({ status: "unsubscribed", updated_at: new Date().toISOString() }).eq("id", c.id); await addEvent(db, c.id, "unsubscribed", "Dal link nell'e-mail"); }
  return true;
}
/** Link at the bottom of every campaign e-mail: one click, no login. */
export async function GET(req: Request) {
  const ok = await unsubscribe(req);
  return page(ok ? "<h1>C'est fait.</h1><p>Vous ne recevrez plus de messages de notre part.<br>You will not receive further e-mails from us.</p>" : "<h1>Lien non valide</h1><p>Écrivez-nous à info@televet.co et nous vous retirons de la liste.</p>");
}
/** One-click unsubscribe from the mail client (List-Unsubscribe-Post). */
export async function POST(req: Request) { await unsubscribe(req); return new Response(null, { status: 204 }); }
