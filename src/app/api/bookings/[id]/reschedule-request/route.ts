import { adminClient, handle, HttpError, json, userFromRequest } from "@/lib/supabase";
import { notifyRescheduleRequest } from "@/lib/vet-notify";

/**
 * POST /api/bookings/:id/reschedule-request — the owner asks to move a confirmed appointment that has not started.
 * Nothing changes in the diary: the vet (and Televet staff) get an e-mail with the client's contact details and agree on a
 * new time with them. This is what is left to the client less than 24 hours before the start, when a refund can no longer be asked.
 */
export const POST = handle(async (req, ctx) => {
  const { id } = await ctx.params;
  const user = await userFromRequest(req);
  if (!user) throw new HttpError(401, "sign in required");
  const { data: b } = await adminClient().from("bookings").select("id, owner_id, status, starts_at").eq("id", id).maybeSingle();
  if (!b || b.owner_id !== user.id) throw new HttpError(404, "not found");
  if (b.status !== "confirmed") throw new HttpError(409, "not_confirmed");
  if (Date.parse(b.starts_at) <= Date.now()) throw new HttpError(409, "already_started");
  await notifyRescheduleRequest(id, user.email ?? null);
  return json({ ok: true });
});
