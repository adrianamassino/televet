import { adminClient, handle, HttpError, json } from "@/lib/supabase";
import { requireStaff } from "@/lib/admin";
import { audit } from "@/lib/admin-data";
import { cancelPayment, refundPayment } from "@/lib/payments/stripe";
import { refund } from "@/lib/payments/mercadopago";

/**
 * POST /api/admin/bookings/:id/refund — staff approve the refund of a cancelled (or declined) appointment paid online.
 * Never automatic (Adriana, 28/12/2026): a person presses the button in the admin. The whole amount goes back to the client:
 * Stripe authorization released, or captured payment refunded with the transfer to the vet reversed and the Televet fee returned;
 * Mercado Pago payment refunded from the vet's account.
 */
export const POST = handle(async (req, ctx) => {
  const staff = await requireStaff(req);
  const { id } = await ctx.params;
  const db = adminClient();
  const { data: b } = await db.from("bookings").select("id, status, provider, payment_ref, payment_status, practice_id, starts_at").eq("id", id).maybeSingle();
  if (!b) throw new HttpError(404, "not found");
  if (b.status !== "cancelled" && b.status !== "declined") throw new HttpError(409, "not_cancelled");
  if (!b.provider || !b.payment_ref || (b.payment_status !== "captured" && b.payment_status !== "authorized")) throw new HttpError(409, "nothing_to_refund");
  if (b.provider === "stripe") {
    try { if (b.payment_status === "authorized") await cancelPayment(b.payment_ref); else await refundPayment(b.payment_ref); }
    catch (e) { if (!/already been refunded|status of canceled/i.test(e instanceof Error ? e.message : "")) throw new HttpError(502, "refund_failed"); }
  } else if (b.provider === "mercadopago") {
    const { data: sec } = await db.from("practice_secrets").select("mp_access_token").eq("practice_id", b.practice_id).single();
    if (!sec?.mp_access_token) throw new HttpError(502, "refund_failed");
    await refund(sec.mp_access_token, b.payment_ref);
  } else throw new HttpError(409, "nothing_to_refund");
  const { data: won } = await db.from("bookings").update({ payment_status: "refunded" }).eq("id", id).eq("payment_status", b.payment_status).select("id");
  if (!won?.length) throw new HttpError(409, "nothing_to_refund");
  await audit(db, staff.email ?? "staff", "refund_booking", { type: "booking", id, label: b.starts_at });
  return json({ ok: true });
});
