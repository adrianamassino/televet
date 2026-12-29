import { adminClient, handle, HttpError, json, userFromRequest } from "@/lib/supabase";
import { syncStripeBooking } from "@/lib/payments/sync";

/**
 * POST /api/bookings/:id/paid — the booking page calls it as soon as the card form says the payment went through: the site
 * asks Stripe itself instead of waiting for Stripe's notification. Returns where the booking stands.
 */
export const POST = handle(async (req, ctx) => {
  const { id } = await ctx.params;
  const user = await userFromRequest(req);
  if (!user) throw new HttpError(401, "sign in required");
  const db = adminClient();
  const { data: b } = await db.from("bookings").select("id, owner_id").eq("id", id).maybeSingle();
  if (!b || b.owner_id !== user.id) throw new HttpError(404, "not found");
  const payment = await syncStripeBooking(id);
  const { data: now } = await db.from("bookings").select("status").eq("id", id).maybeSingle();
  return json({ payment, status: now?.status ?? "pending" });
});
