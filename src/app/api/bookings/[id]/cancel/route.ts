import { adminClient, handle, HttpError, json, userFromRequest } from "@/lib/supabase";
import { cancelPayment } from "@/lib/payments/stripe";
import { refund } from "@/lib/payments/mercadopago";
import { pushBooking } from "@/lib/push";
import { notifyVetCancelled, notifyStaffRefundWaiting } from "@/lib/vet-notify";

/**
 * POST /api/bookings/:id/cancel — the owner cancels.
 * - A request the vet has not accepted yet (also used when a payment is abandoned): nothing was charged, so the Stripe
 *   authorization is released (a Mercado Pago payment is returned), as before.
 * - A confirmed appointment, until it starts (Adriana, 28/12/2026: "better a cancellation than a no-show"): the appointment
 *   is cancelled and the vet is told by push and e-mail, but the money does NOT move here. Adriana: the refund must be
 *   approved, never automatic. The booking stays "cancelled" with its payment as it was; staff approve the refund in the
 *   admin (POST /api/admin/bookings/:id/refund) and are told by e-mail that one is waiting.
 *   Rule set by Adriana the same day: a refund can be asked only 24 hours or more before the start. Later than that the
 *   client can still cancel (the vet must know), but no refund request is opened: they can ask to reschedule instead
 *   (POST /api/bookings/:id/reschedule-request).
 */
/** A refund can be asked up to this long before the appointment starts. */
const REFUND_NOTICE_MS = 24 * 3600 * 1000;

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
  if (!wasConfirmed) {
  if (b.provider === "stripe" && b.payment_ref && (b.payment_status === "authorized" || b.payment_status === "pending")) {
    try { await cancelPayment(b.payment_ref); }
    catch (e) { if (!/status of canceled/i.test(e instanceof Error ? e.message : "")) throw new HttpError(502, "payment_cancel_failed"); }
    payment_status = b.payment_status === "authorized" ? "refunded" : "failed";
  }
  if (b.provider === "mercadopago" && b.payment_ref && b.payment_status === "captured") {
    const { data: sec } = await db.from("practice_secrets").select("mp_access_token").eq("practice_id", b.practice_id).single();
    if (!sec?.mp_access_token) throw new HttpError(502, "payment_cancel_failed");
    await refund(sec.mp_access_token, b.payment_ref); payment_status = "refunded";
  }
  }
  const { data: won } = await db.from("bookings").update({ status: "cancelled", payment_status }).eq("id", id).eq("status", b.status).select("id");
  if (!won?.length) throw new HttpError(409, "not_pending");
  if (b.payment_status !== "pending" || wasConfirmed) await pushBooking(id, "vet_cancelled"); // the vet had been told about this booking
  const paid = b.payment_status === "captured" || b.payment_status === "authorized";
  const inTime = Date.parse(b.starts_at) - Date.now() >= REFUND_NOTICE_MS;
  const refundWaiting = wasConfirmed && paid && inTime;
  if (wasConfirmed) await notifyVetCancelled(id); // an appointment in the vet's diary: by e-mail too
  if (refundWaiting) await notifyStaffRefundWaiting(id);
  return json({ ok: true, refund: refundWaiting ? "to_approve" : wasConfirmed && paid ? "too_late" : "none" });
});
