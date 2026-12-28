import { isCronRequest } from "@/lib/cron-auth";
import { adminClient } from "@/lib/supabase";
import { importContacts } from "@/lib/crm";
import { CRM_COLLECT, cleanCollected, townsFromDirectory } from "@/lib/crm-collect";

export const dynamic = "force-dynamic";

/**
 * POST /api/cron/crm-contacts { country, source, rows } — clinic contacts found by the repository's collecting job
 * (scripts/collect-contacts.ts) enter the CRM. Only that job can call it (its short-lived GitHub token), only for the
 * countries open to collection, and every row is checked again here. A contact already known keeps its status and
 * history: the import only adds the new labels and fills what was empty (town, phone). When the map gives no town for
 * a clinic, the one of our directory is used.
 */
export async function POST(req: Request) {
  if (!(await isCronRequest(req))) return new Response("unauthorized", { status: 401 });
  let b: { country?: string; source?: string; rows?: unknown };
  try { b = await req.json(); } catch { return Response.json({ error: "json" }, { status: 400 }); }
  const country = String(b.country ?? "").toUpperCase().slice(0, 2);
  if (!CRM_COLLECT[country]) return Response.json({ error: "country not open to collection" }, { status: 400 });
  const rows = cleanCollected(b.rows, country);
  if (!rows.length) return Response.json({ received: 0, added: 0, updated: 0, known: 0 });
  try {
    const db = adminClient();
    await townsFromDirectory(db, country, rows).catch(() => 0);   // a contact without its town is still a contact
    const r = await importContacts(db, rows, { country, source: String(b.source ?? "").replace(/[<>]/g, "").trim().slice(0, 80) || "Raccolta automatica" });
    return Response.json({ received: rows.length, ...r });
  } catch (e) { return Response.json({ error: (e as Error).message.slice(0, 200) }, { status: 500 }); }
}
