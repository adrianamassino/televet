import { adminClient, handle, HttpError, json } from "@/lib/supabase";
import { requireStaff } from "@/lib/admin";
import { importContacts, parseContacts, syncSignups } from "@/lib/crm";

/** GET /api/admin/crm/contacts?q=&country=&tag=&status= — prospect contacts with their last contact date. */
export const GET = handle(async (req) => {
  await requireStaff(req);
  const u = new URL(req.url).searchParams, db = adminClient();
  await syncSignups(db);
  let q = db.from("crm_contacts").select("id, email, name, organization, phone, country, city, tags, source, status, practice_id, created_at, updated_at", { count: "exact" }).order("updated_at", { ascending: false }).limit(300);
  if (u.get("country")) q = q.eq("country", u.get("country")!);
  if (u.get("tag")) q = q.contains("tags", [u.get("tag")!]);
  if (u.get("status")) q = q.eq("status", u.get("status")!);
  const s = (u.get("q") ?? "").replace(/[%,()]/g, " ").trim();
  if (s) q = q.or(`email.ilike.%${s}%,name.ilike.%${s}%,organization.ilike.%${s}%,city.ilike.%${s}%`);
  const { data, count, error } = await q;
  if (error) throw new HttpError(500, error.message);
  const { data: all } = await db.from("crm_contacts").select("country, tags, status").limit(20000);
  const countries: Record<string, number> = {}, tags: Record<string, number> = {}, statuses: Record<string, number> = {};
  for (const c of all ?? []) { if (c.country) countries[c.country] = (countries[c.country] ?? 0) + 1; statuses[c.status] = (statuses[c.status] ?? 0) + 1; for (const t of c.tags ?? []) tags[t] = (tags[t] ?? 0) + 1; }
  return json({ items: data ?? [], total: count ?? 0, facets: { countries, tags, statuses, all: all?.length ?? 0 } });
});

/** POST { text, country?, tags?, source? } — imports a pasted list or CSV. Known e-mails keep their status and history; new tags are added. */
export const POST = handle(async (req) => {
  await requireStaff(req);
  const b = (await req.json()) as { text?: string; country?: string; tags?: string[]; source?: string };
  const { rows, invalid } = parseContacts(String(b.text ?? ""));
  if (!rows.length) throw new HttpError(400, "Nessuna e-mail valida trovata");
  if (rows.length > 5000) throw new HttpError(400, "Massimo 5000 contatti per importazione");
  let r;
  try { r = await importContacts(adminClient(), rows, { country: b.country, tags: b.tags, source: b.source }); } catch (e) { throw new HttpError(500, (e as Error).message); }
  return json({ ...r, invalid });
});
