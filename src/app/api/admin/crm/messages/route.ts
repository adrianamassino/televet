import { adminClient, handle, HttpError, json } from "@/lib/supabase";
import { requireStaff } from "@/lib/admin";

const STATUSES = ["open", "answered", "closed"];

/**
 * GET /api/admin/crm/messages?status=open|answered|closed|all — the e-mails that arrived for the team (newest first),
 * each with its contact, and what is still missing for the inbox to work (so the page can say it plainly).
 */
export const GET = handle(async (req) => {
  await requireStaff(req);
  const db = adminClient(), want = new URL(req.url).searchParams.get("status") ?? "open";
  let q = db.from("crm_messages").select("id, contact_id, kind, from_email, from_name, subject, body, draft, status, handled_by, handled_at, created_at, crm_contacts(name, organization, country, city, status)").eq("direction", "in").order("created_at", { ascending: false }).limit(200);
  if (STATUSES.includes(want)) q = q.eq("status", want);
  const { data, error } = await q;
  if (error) throw new HttpError(500, error.message);
  const { data: all } = await db.from("crm_messages").select("status, kind").eq("direction", "in").limit(20000);
  const counts: Record<string, number> = { open: 0, answered: 0, closed: 0 };
  for (const m of all ?? []) counts[m.status] = (counts[m.status] ?? 0) + 1;
  const items = (data ?? []).map(({ body, draft, ...m }) => ({ ...m, excerpt: String(body ?? "").replace(/\s+/g, " ").slice(0, 220), hasDraft: !!draft }));
  return json({ items, counts, setup: { inbound: !!process.env.RESEND_WEBHOOK_SECRET, read: !!process.env.RESEND_API_KEY, assistant: !!process.env.ANTHROPIC_API_KEY, send: !!(process.env.BREVO_API_KEY || process.env.RESEND_API_KEY) } });
});
