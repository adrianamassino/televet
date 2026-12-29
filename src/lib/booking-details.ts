import { adminClient } from "@/lib/supabase";
import { autoConfirmIfEnabled } from "@/lib/booking-confirm";
import { notifyVetNewBooking } from "@/lib/vet-notify";

/** How long a paid booking waits for its animal and reason before the vet is told without them. */
export const DETAILS_WAIT_MIN = 15;

/**
 * The details of a booking are in (or will not come): from here it behaves like any other booking. When it is paid (or
 * needs no online payment) it is confirmed at once if the vet confirms automatically, and the vet is told, once.
 */
export async function releaseDetails(bookingId: string): Promise<void> {
  const db = adminClient();
  const { data: first } = await db.from("bookings").update({ details_pending: false }).eq("id", bookingId).eq("details_pending", true).select("id, status, provider, payment_status");
  const b = first?.[0];
  if (!b || (b.status !== "pending" && b.status !== "confirmed")) return;
  const paid = b.provider === null || b.payment_status === "none" || b.payment_status === "authorized" || b.payment_status === "captured";
  if (!paid) return;   // the payment is not through yet: its arrival will tell the vet (payments/sync.ts)
  await autoConfirmIfEnabled(bookingId);
  await notifyVetNewBooking(bookingId);
}

/** Bookings whose client paid and then never filled in the animal: after a short wait the vet is told anyway. Never throws. */
export async function finishStaleDetails(practitionerId?: string): Promise<void> {
  try {
    let q = adminClient().from("bookings").select("id").eq("details_pending", true).in("status", ["pending", "confirmed"])
      .lt("created_at", new Date(Date.now() - DETAILS_WAIT_MIN * 60000).toISOString());
    if (practitionerId) q = q.eq("practitioner_id", practitionerId);
    const { data } = await q.limit(20);
    for (const b of data ?? []) await releaseDetails(b.id);
  } catch (e) { console.error("stale details", e); }
}
