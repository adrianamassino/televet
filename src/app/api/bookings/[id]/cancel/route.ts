import { adminClient, handle, HttpError, json, userFromRequest } from "@/lib/supabase";
import { cancelPayment, refundPayment } from "@/lib/payments/stripe";
import { refund } from "@/lib/payments/mercadopago";
import { pushBooking } from "@/lib/push";
import { notifyVetCancelled } from "@/lib/vet-notify";

/**
 * POST /api/bookings/:id/cancel — the owner cancels: a request the vet has not accepted yet (also used when a payment is
 * abandoned) or, since 28/12/2026 (Adriana: "better a cancellation than a no-show"), a confirmed appointment until it starts.
 * The owner gets everything back automatically: a Stripe authorization is released, a captured Stripe payment is refunded
 * (transfer to the vet reversed, Televet fee returned), a Mercado Pago payment is refunded. The vet is told by push and e-mail.
 */
export const POST = handle(async (req, ctx) => {
  const { id } = await ctx.params;
  const user = await userFromRequest(req);
  if (!user) throw new HttpError(401, "sign in required");
  const db = adminClient();
  const { data: b } = await db.from("bookings").select("id, owner_id, status, starts_at, provider, payment_ref, payment_status, practice_id").eq("id", id).maybeSingle();
  if (!b || b.owner_id !== user.id) throw new HttpError(404, "not found");
  const wasConfirmed = b.status === "confirmed";
  if (b.status !== "pending" && !wasConfirmed) throw new HttpError(409, "not_pending");
  if (wasConfirmed && Date.parse(b.starts_at) <= Date.now()) throw new HttpError(409, "already_started");
  let payment_status: string = b.payment_status;
  if (b.provider === "stripe" && b.payment_ref && (b.payment_status === "authorized" || b.payment_status === "pending")) {
    try { await cancelPayment(b.payment_ref); }
    catch (e) { if (!/status of canceled/i.test(e instanceof Error ? e.message : "")) throw new HttpError(502, "payment_cancel_failed"); }
    payment_status = b.payment_status === "authorized" ? "refunded" : "failed";
  }
  if (b.provider === "stripe" && b.payment_ref && b.payment_status === "captured") {
    try { await refundPayment(b.payment_ref); }
    catch (e) { if (!/already been refunded/i.test(e instanceof Error ? e.message : "")) throw new HttpError(502, "payment_cancel_failed"); }
    payment_status = "refunded";
  }
  if (b.provider === "mercadopago" && b.payment_ref && b.payment_status === "captured") {
    const { data: sec } = await db.from("practice_secrets").select("mp_access_token").eq("practice_id", b.practice_id).single();
    if (!sec?.mp_access_token) throw new HttpError(502, "payment_cancel_failed");
    await refund(sec.mp_access_token, b.payment_ref); payment_status = "refunded";
  }
  const { data: won } = await db.from("bookings").update({ status: "cancelled", payment_status }).eq("id", id).eq("status", b.status).select("id");
  if (!won?.length) throw new HttpError(409, "not_pending");
  if (b.payment_status !== "pending" || wasConfirmed) await pushBooking(id, "vet_cancelled"); // the vet had been told about this booking
  if (wasConfirmed) await notifyVetCancelled(id); // an appointment in the vet's diary: by e-mail too
  return json({ ok: true, refunded: payment_status === "refunded" });
});
