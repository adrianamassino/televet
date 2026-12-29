import { adminClient } from "@/lib/supabase";
import { capturePayment } from "@/lib/payments/stripe";
import { pushBookingToGoogle } from "@/lib/calendar/push";
import { ensureRoom, loadBooking, sendConfirmation } from "@/lib/booking-mail";
import { pushBooking } from "@/lib/push";

/**
 * Confirms a pending booking: captures a Stripe authorization, marks it confirmed, creates the video room and e-mails the owner.
 * Used by the vet's manual "accept" and by automatic confirmation (see confirmsAutomatically). Safe to call twice: only one call wins.
 * Returns false when the booking was not pending (already handled).
 */
export async function confirmBooking(id: string): Promise<boolean> {
  const db = adminClient();
  const { data: b } = await db.from("bookings").select("id, status, provider, payment_ref, payment_status").eq("id", id).single();
  if (!b || b.status !== "pending") return false;
  if (b.provider === "stripe" && b.payment_ref && b.payment_status === "authorized") await capturePayment(b.payment_ref);
  const { data: won } = await db.from("bookings").update({ status: "confirmed" }).eq("id", id).eq("status", "pending").select("id");
  if (!won?.length) return false;
  const full = await loadBooking(id);
  if (full) {
    await ensureRoom(full).catch((e) => console.error("video room", e));
    await pushBookingToGoogle(full);
    await sendConfirmation(full).catch((e) => console.error("confirmation email", e));
  }
  await pushBooking(id, "owner_confirmed");
  return true;
}

/**
 * Will a booking with this vet be confirmed without asking the vet? Always (Adriana, 29/12/2026: "there is no confirmation,
 * it is automatic; the payment must be taken at once"). The time was free when it was booked, the server checked it again,
 * and a paid appointment is captured as soon as the card goes through. Before that date it depended on a connected
 * calendar or on the clinic's "automatic confirmation" switch; the arguments are kept for the callers.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function confirmsAutomatically(_practice?: { auto_confirm?: boolean | null } | null, _practitionerId?: string): Promise<boolean> {
  return true;
}

/** Confirms the booking when the rule above says so and any online payment is secured. */
export async function autoConfirmIfEnabled(id: string): Promise<void> {
  const { data: b } = await adminClient().from("bookings").select("status, provider, payment_status, practitioner_id, practices(auto_confirm)").eq("id", id).single();
  if (!b || b.status !== "pending") return;
  const paid = b.provider === null || b.payment_status === "none" || b.payment_status === "authorized" || b.payment_status === "captured";
  if (!paid) return;
  const practice = (b as unknown as { practices: { auto_confirm: boolean } | null }).practices;
  if (await confirmsAutomatically(practice, b.practitioner_id)) await confirmBooking(id).catch((e) => console.error("auto confirm", e));
}
