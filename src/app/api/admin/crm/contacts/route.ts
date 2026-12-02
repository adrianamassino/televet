import { adminClient, handle, HttpError, json } from "@/lib/supabase";
import { requireStaff } from "@/lib/admin";
import { addEvent, parseContacts, syncSignups } from "@/lib/crm";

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
  const db = adminClient();
  const country = (b.country ?? "").toUpperCase().slice(0, 2) || null;
  const extra = (b.tags ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean);
  const existing = new Map<string, { id: string; tags: string[] }>();
  for (let i = 0; i < rows.length; i += 200) {
    const { data } = await db.from("crm_contacts").select("id, email, tags").in("email", rows.slice(i, i + 200).map((r) => r.email));
    for (const c of data ?? []) existing.set(c.email, c);
  }
  let added = 0, updated = 0;
  const fresh = rows.filter((r) => !existing.has(r.email)).map((r) => ({ email: r.email, name: r.name ?? null, organization: r.organization ?? null, phone: r.phone ?? null, city: r.city ?? null, country: r.country || country, tags: [...new Set([...(r.tags ?? []), ...extra])], source: b.source?.trim() || "import" }));
  for (let i = 0; i < fresh.length; i += 500) {
    const { data, error } = await db.from("crm_contacts").insert(fresh.slice(i, i + 500)).select("id");
    if (error) throw new HttpError(500, error.message);
    added += data?.length ?? 0;
    if (data?.length) await db.from("crm_events").insert(data.map((c) => ({ contact_id: c.id, type: "imported", detail: b.source?.trim() || "Importazione" })));
  }
  for (const r of rows) {
    const e = existing.get(r.email);
    if (!e) continue;
    const tags = [...new Set([...(e.tags ?? []), ...(r.tags ?? []), ...extra])];
    if (tags.length !== (e.tags ?? []).length) { await db.from("crm_contacts").update({ tags }).eq("id", e.id); await addEvent(db, e.id, "imported", `Etichette aggiunte: ${tags.filter((t) => !(e.tags ?? []).includes(t)).join(", ")}`); updated++; }
  }
  return json({ added, updated, known: existing.size, invalid });
});
