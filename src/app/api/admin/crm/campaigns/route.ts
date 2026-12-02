import { adminClient, handle, HttpError, json } from "@/lib/supabase";
import { requireStaff } from "@/lib/admin";
import { campaignPlan, dailyCap, sentToday } from "@/lib/crm";

/** GET — campaigns with what was sent and what is still to send. */
export const GET = handle(async (req) => {
  await requireStaff(req);
  const db = adminClient();
  const { data } = await db.from("crm_campaigns").select("*").order("created_at", { ascending: false }).limit(100);
  const items = await Promise.all((data ?? []).map(async (k) => { const p = await campaignPlan(db, k); return { ...k, stats: { audience: p.audience, toSend: p.first.length, followNow: p.followNow.length, followLater: p.followLater, sent: p.sent, followups: p.followups, unsubscribed: p.unsubscribed, interested: p.interested, signedUp: p.signedUp } }; }));
  return json({ items, sentToday: await sentToday(db), dailyCap: dailyCap(), provider: !!(process.env.BREVO_API_KEY || process.env.RESEND_API_KEY) });
});

/** POST — new campaign (always a draft: nothing is sent until it is started). */
export const POST = handle(async (req) => {
  const staff = await requireStaff(req);
  const b = (await req.json()) as Record<string, unknown>;
  const s = (k: string) => (typeof b[k] === "string" ? (b[k] as string).trim() : "");
  if (!s("name") || !s("subject") || !s("body")) throw new HttpError(400, "Nome, oggetto e testo sono obbligatori");
  const days = Number(b.followup_days) || null;
  if (days && !s("followup_body")) throw new HttpError(400, "Scrivi il testo del rilancio oppure togli i giorni");
  const { data, error } = await adminClient().from("crm_campaigns").insert({ name: s("name"), subject: s("subject"), body: s("body"), country: s("country").toUpperCase().slice(0, 2) || null, tag: s("tag").toLowerCase() || null, followup_days: days, followup_subject: s("followup_subject") || null, followup_body: s("followup_body") || null, created_by: staff.email }).select("id").single();
  if (error) throw new HttpError(500, error.message);
  return json({ id: data.id });
});
