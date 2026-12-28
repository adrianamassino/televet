import { adminClient, handle, HttpError, json } from "@/lib/supabase";
import { requireStaff } from "@/lib/admin";
import { audit } from "@/lib/admin-data";
import { fillSubject, renderMail, runCampaigns } from "@/lib/crm";
import { sendEmail } from "@/lib/notify";

/** POST { action: "test" | "start" | "pause" | "run" } — test = one e-mail to the signed-in admin; run = send the next batch now. */
export const POST = handle(async (req, { params }) => {
  const staff = await requireStaff(req);
  const { id } = await params, db = adminClient();
  const { action } = (await req.json()) as { action?: string };
  const { data: k } = await db.from("crm_campaigns").select("*").eq("id", id).maybeSingle();
  if (!k) throw new HttpError(404, "not found");
  if (action === "test") {
    const me = { name: "Dr. Esempio", organization: "Clinica Esempio", country: k.country, unsub_token: "00000000-0000-0000-0000-000000000000" };
    const ok = await sendEmail(staff.email!, `[PROVA] ${fillSubject(k.subject, me)}`, renderMail(k.body, me), { replyTo: process.env.CRM_REPLY_TO || "info@televet.co" });
    if (ok && k.followup_body) await sendEmail(staff.email!, `[PROVA rilancio] ${fillSubject(k.followup_subject || `Re: ${k.subject}`, me)}`, renderMail(k.followup_body, me));
    if (!ok) throw new HttpError(502, "E-mail non inviata: controlla le chiavi Brevo/Resend su Cloudflare");
    return json({ ok: true, to: staff.email });
  }
  if (action === "start") {
    if (k.status === "done") throw new HttpError(400, "Campagna già conclusa");
    await db.from("crm_campaigns").update({ status: "active", started_at: k.started_at ?? new Date().toISOString() }).eq("id", id);
    await audit(db, staff.email!, "crm_start", { type: "crm_campaign", id, label: k.name });
    return json({ ok: true });
  }
  if (action === "pause") { await db.from("crm_campaigns").update({ status: "paused" }).eq("id", id); return json({ ok: true }); }
  if (action === "run") {
    if (k.status !== "active") throw new HttpError(400, "Avvia prima la campagna");
    return json(await runCampaigns(db, 20, id));
  }
  throw new HttpError(400, "azione sconosciuta");
});

/** PATCH — edit a campaign that is still a draft or paused. */
export const PATCH = handle(async (req, { params }) => {
  await requireStaff(req);
  const { id } = await params, db = adminClient();
  const b = (await req.json()) as Record<string, unknown>;
  const { data: k } = await db.from("crm_campaigns").select("status").eq("id", id).maybeSingle();
  if (!k) throw new HttpError(404, "not found");
  if (k.status === "active") throw new HttpError(400, "Metti in pausa la campagna prima di modificarla");
  const up: Record<string, unknown> = {};
  for (const f of ["name", "subject", "body", "followup_subject", "followup_body"]) if (typeof b[f] === "string") up[f] = (b[f] as string).trim() || null;
  if ("followup_days" in b) up.followup_days = Number(b.followup_days) || null;
  if (typeof b.country === "string") up.country = b.country.toUpperCase().slice(0, 2) || null;
  if (typeof b.tag === "string") up.tag = b.tag.trim().toLowerCase() || null;
  const { error } = await db.from("crm_campaigns").update(up).eq("id", id);
  if (error) throw new HttpError(400, error.message);
  return json({ ok: true });
});

export const DELETE = handle(async (req, { params }) => {
  await requireStaff(req);
  const { id } = await params, db = adminClient();
  const { data: k } = await db.from("crm_campaigns").select("status").eq("id", id).maybeSingle();
  if (k?.status === "active") throw new HttpError(400, "Metti in pausa la campagna prima di eliminarla");
  await db.from("crm_campaigns").delete().eq("id", id);
  return json({ ok: true });
});
