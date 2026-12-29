import { adminClient } from "@/lib/supabase";
import { cancelPayment, stripe } from "@/lib/payments/stripe";
import { autoConfirmIfEnabled } from "@/lib/booking-confirm";
import { notifyVetNewBooking } from "@/lib/vet-notify";

/**
 * A card has been authorized for this Stripe payment: the bookings waiting for it become "authorized", are confirmed at
 * once when the vet confirms automatically, and the vet is told (once). Used by the Stripe notification (webhook) AND by
 * the direct check below, so a booking no longer depends on the notification arriving.
 */
export async function markAuthorized(paymentIntentId: string): Promise<void> {
  const db = adminClient();
  const { data: rows } = await db.from("bookings").select("id, status, details_pending").eq("payment_ref", paymentIntentId);
  for (const r of rows ?? []) {
    if (r.status !== "pending") {
      // The time was given back before the payment went through (finished too late, or the request was withdrawn): nothing is kept on the card.
      if (r.status !== "confirmed") { await cancelPayment(paymentIntentId).catch(() => undefined); await db.from("bookings").update({ payment_status: "refunded" }).eq("id", r.id); }
      continue;
    }
    // only the first call finds the payment still "pending": the vet is told once
    const { data: first } = await db.from("bookings").update({ payment_status: "authorized" }).eq("id", r.id).in("payment_status", ["pending", "failed"]).select("id");
    // the animal and the reason are still being filled in: the vet is told, and the appointment confirmed, when they arrive
    if ((r as { details_pending?: boolean }).details_pending) continue;
    await autoConfirmIfEnabled(r.id);   // confirmed at once when the vet's calendar is synced or automatic confirmation is on
    if (first?.length) await notifyVetNewBooking(r.id);
  }
}

export type PaidState = "authorized" | "captured" | "processing" | "unpaid" | "unknown";

/**
 * Asks Stripe where the payment of a booking stands and brings the booking up to date (29/12/2026: the notifications from
 * Stripe were not reaching the site, so paid bookings stayed "pending" and were cancelled after half an hour).
 * "unknown" = Stripe did not answer: the caller must not conclude that nothing was paid.
 */
export async function syncStripeBooking(bookingId: string): Promise<PaidState> {
  const db = adminClient();
  const { data: b } = await db.from("bookings").select("id, provider, payment_ref, payment_status").eq("id", bookingId).maybeSingle();
  if (!b || b.provider !== "stripe" || !b.payment_ref) return "unpaid";
  if (b.payment_status === "authorized" || b.payment_status === "captured") return b.payment_status;
  let status: string;
  try { status = (await stripe().paymentIntents.retrieve(b.payment_ref)).status; } catch (e) { console.error("stripe sync", e); return "unknown"; }
  if (status === "requires_capture") { await markAuthorized(b.payment_ref); return "authorized"; }
  if (status === "succeeded") { await db.from("bookings").update({ payment_status: "captured" }).eq("id", b.id); return "captured"; }
  if (status === "processing" || status === "requires_action") return "processing";
  return "unpaid";
}
