import { adminClient, handle, HttpError, json } from "@/lib/supabase";
import { requireStaff } from "@/lib/admin";

/** GET ?days=30&site=FR — internal analytics: pages seen, visits, visitor countries, origins, conversions by page. */
export const GET = handle(async (req) => {
  await requireStaff(req);
  const q = new URL(req.url).searchParams;
  const days = Math.min(365, Math.max(1, Number(q.get("days")) || 30)), site = /^[A-Za-z]{2}$/.test(q.get("site") ?? "") ? q.get("site")!.toUpperCase() : null;
  const { data, error } = await adminClient().rpc("admin_site_analytics", { days, site });
  if (error) throw new HttpError(500, error.message);
  return json(data ?? {});
});
