import { adminClient, handle, json } from "@/lib/supabase";
import { requireStaff } from "@/lib/admin";
import { audit } from "@/lib/admin-data";
import { syncAll } from "@/lib/calendar/sync";

/** GET → how many calendars are connected and in which state. POST → runs the calendar sync now (same job as the scheduler). */
const state = async () => {
  const db = adminClient();
  const { data } = await db.from("calendar_connections").select("status, provider, last_sync_at, last_error, practitioners(display_name, practices(name))");
  const rows = (data ?? []) as unknown as { status: string; provider: string; last_sync_at: string | null; last_error: string | null; practitioners: { display_name: string; practices: { name: string } | null } | null }[];
  return {
    total: rows.length, ok: rows.filter((r) => r.status === "active" && r.last_sync_at).length, never: rows.filter((r) => r.status === "active" && !r.last_sync_at).length,
    errors: rows.filter((r) => r.status !== "active" || r.last_error).map((r) => ({ vet: r.practitioners?.display_name ?? "?", clinic: r.practitioners?.practices?.name ?? "?", provider: r.provider, error: (r.last_error ?? r.status).slice(0, 160) })),
  };
};
export const GET = handle(async (req) => { await requireStaff(req); return json(await state()); });
export const POST = handle(async (req) => {
  const staff = await requireStaff(req);
  const result = await syncAll();
  const s = await state();
  await audit(adminClient(), staff.email ?? staff.id, "sync_calendars", { type: "calendar", label: `${s.ok}/${s.total}` }, { errors: s.errors.length });
  return json({ ...s, result });
});
