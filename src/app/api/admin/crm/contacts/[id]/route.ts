import { adminClient, handle, HttpError, json } from "@/lib/supabase";
import { requireStaff } from "@/lib/admin";
import { addEvent, CRM_STATUS, type CrmStatus } from "@/lib/crm";

/** GET — one contact with its whole history (imports, e-mails, follow-ups, account creation, notes). */
export const GET = handle(async (req, { params }) => {
  await requireStaff(req);
  const { id } = await params, db = adminClient();
  const { data: c } = await db.from("crm_contacts").select("*").eq("id", id).maybeSingle();
  if (!c) throw new HttpError(404, "not found");
  const { data: events } = await db.from("crm_events").select("id, type, detail, created_at").eq("contact_id", id).order("created_at", { ascending: false }).limit(200);
  const { data: practice } = c.practice_id ? await db.from("practices").select("id, name, review_status, created_at, stripe_status").eq("id", c.practice_id).maybeSingle() : { data: null };
  const { unsub_token: _t, ...contact } = c;
  return json({ contact, events: events ?? [], practice });
});

/** PATCH { status?, note?, name?, organization?, phone?, city?, country?, tags? } */
export const PATCH = handle(async (req, { params }) => {
  const staff = await requireStaff(req);
  const { id } = await params, db = adminClient();
  const b = (await req.json()) as Record<string, unknown>;
  const { data: c } = await db.from("crm_contacts").select("id, status").eq("id", id).maybeSingle();
  if (!c) throw new HttpError(404, "not found");
  const up: Record<string, unknown> = { updated_at: new Date().toISOString() };
  for (const k of ["name", "organization", "phone", "city"]) if (typeof b[k] === "string") up[k] = (b[k] as string).trim() || null;
  if (typeof b.country === "string") up.country = b.country.toUpperCase().slice(0, 2) || null;
  if (Array.isArray(b.tags)) up.tags = [...new Set(b.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean))];
  if (typeof b.status === "string") {
    if (!CRM_STATUS.includes(b.status as CrmStatus)) throw new HttpError(400, "stato non valido");
    if (b.status !== c.status) { up.status = b.status; await addEvent(db, id, "status", `${c.status} → ${b.status} (${staff.email})`); }
  }
  if (typeof b.note === "string" && b.note.trim()) await addEvent(db, id, "note", `${b.note.trim()} (${staff.email})`);
  await db.from("crm_contacts").update(up).eq("id", id);
  return json({ ok: true });
});

export const DELETE = handle(async (req, { params }) => {
  await requireStaff(req);
  const { id } = await params;
  await adminClient().from("crm_contacts").delete().eq("id", id);
  return json({ ok: true });
});
