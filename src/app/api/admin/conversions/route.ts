import { adminClient, handle, HttpError, json } from "@/lib/supabase";
import { requireStaff } from "@/lib/admin";

/** GET ?days=30 — reads, button clicks, bookings started / sent / paid, per article and language. */
export const GET = handle(async (req) => {
  await requireStaff(req);
  const days = Math.min(365, Math.max(1, Number(new URL(req.url).searchParams.get("days")) || 30));
  const { data, error } = await adminClient().rpc("site_event_stats", { days });
  if (error) throw new HttpError(500, error.message);
  return json({ days, rows: data ?? [] });
});
