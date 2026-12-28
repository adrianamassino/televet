import { adminClient, handle, HttpError, json } from "@/lib/supabase";
import { requireStaff } from "@/lib/admin";

/**
 * GET /api/admin/legacy-owners?q=&year=&limit=&offset= — pet owners of the old Televet (2021 → 2026), one row per e-mail,
 * read from the private archive by the database function `admin_legacy_owners` (migration 0028). Staff only, read-only.
 */
export const GET = handle(async (req) => {
  await requireStaff(req);
  const u = new URL(req.url);
  const year = Number(u.searchParams.get("year")), limit = Number(u.searchParams.get("limit")) || 300, offset = Number(u.searchParams.get("offset")) || 0;
  const { data, error } = await adminClient().rpc("admin_legacy_owners", {
    q: (u.searchParams.get("q") ?? "").trim().slice(0, 80) || null, yr: year >= 2000 && year <= 2100 ? year : null,
    lim: Math.min(Math.max(limit, 1), 10000), off: Math.max(offset, 0),
  });
  if (error) throw new HttpError(500, error.message);
  const rows = (data ?? []) as { total: number }[];
  return json({ items: rows, total: Number(rows[0]?.total ?? 0) });
});
