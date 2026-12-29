import Stripe from "stripe";

let _stripe: Stripe | null = null;
export function stripe(): Stripe {
  if (!_stripe) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) throw new Error("STRIPE_SECRET_KEY missing");
    // On Cloudflare Workers the library's default transport (Node's http module) never answers: the request for a payment
    // stayed open and the booking page waited for ever (29/12/2026). The fetch transport works on every runtime.
    // A call that takes too long is given up, so the page can say so instead of waiting.
    _stripe = new Stripe(key, { httpClient: Stripe.createFetchHttpClient(), timeout: 20000, maxNetworkRetries: 1 });
  }
  return _stripe;
}

/** Creates an Express connected account for a practice. */
export async function createConnectedAccount(p: { country: string; email?: string | null; practiceId: string }) {
  return stripe().accounts.create({
    type: "express",
    country: p.country,
    email: p.email ?? undefined,
    capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
    metadata: { practice_id: p.practiceId },
  });
}

/** Hosted onboarding page (identity, bank details…) managed by Stripe. */
export async function onboardingLink(accountId: string, backUrl: string) {
  return stripe().accountLinks.create({
    account: accountId,
    type: "account_onboarding",
    refresh_url: `${backUrl}?stripe=refresh`,
    return_url: `${backUrl}?stripe=done`,
  });
}

export function statusFromAccount(a: Stripe.Account): "onboarding" | "verifying" | "active" | "restricted" {
  if (a.charges_enabled && a.payouts_enabled) return "active";
  if (a.requirements?.disabled_reason) return a.details_submitted ? "restricted" : "onboarding";
  return a.details_submitted ? "verifying" : "onboarding";
}

/**
 * Authorizes the owner's payment now and captures it only when the vet confirms.
 * Destination charge: funds go to the vet's account, Televet keeps application_fee_amount.
 * NOTE: card authorizations expire after ~7 days. For bookings further ahead,
 * save the card with a SetupIntent and charge it closer to the appointment.
 */
export async function createBookingPayment(p: {
  amount: number; currency: string; feeAmount: number; destination: string;
  bookingId: string; customerEmail?: string;
}) {
  return stripe().paymentIntents.create({
    amount: p.amount,
    currency: p.currency.toLowerCase(),
    capture_method: "manual",
    automatic_payment_methods: { enabled: true },
    application_fee_amount: p.feeAmount,
    transfer_data: { destination: p.destination },
    receipt_email: p.customerEmail,
    metadata: { booking_id: p.bookingId },
  }, { idempotencyKey: `booking-${p.bookingId}` });
}

export const capturePayment = (id: string) => stripe().paymentIntents.capture(id);
/** Cancels an uncaptured authorization (the owner is never charged). */
export const cancelPayment = (id: string) => stripe().paymentIntents.cancel(id);
export const refundPayment = (id: string) => stripe().refunds.create({ payment_intent: id, reverse_transfer: true, refund_application_fee: true });

/**
 * An appointment already paid goes to another vet (admin → Appuntamenti → Sposta): the share of the first vet comes back
 * to the platform and goes to the new one. The client's payment itself is untouched. Each step carries a key, so a
 * second try never moves the money twice. Throws when the payment is not captured or Stripe refuses a step.
 */
export async function moveBookingPayout(p: { paymentIntentId: string; bookingId: string; toAccount: string; amount: number; fee: number; currency: string }): Promise<void> {
  const st = stripe(), group = `booking-${p.bookingId}`;
  const pi = await st.paymentIntents.retrieve(p.paymentIntentId, { expand: ["latest_charge"] });
  if (pi.status !== "succeeded" || !pi.latest_charge || typeof pi.latest_charge === "string") throw new Error("payment_not_captured");
  const charge = pi.latest_charge;
  // what was sent to a vet for this booking: the transfer made with the payment, and any made by an earlier move
  const ids = new Set<string>();
  const first = typeof charge.transfer === "string" ? charge.transfer : charge.transfer?.id;
  if (first) ids.add(first);
  for (const t of (await st.transfers.list({ transfer_group: group, limit: 20 })).data) ids.add(t.id);
  for (const id of ids) {
    const t = await st.transfers.retrieve(id);
    if (t.destination === p.toAccount && t.amount_reversed === 0) return;   // already with the new vet
    if (t.amount_reversed < t.amount) await st.transfers.createReversal(id, { refund_application_fee: id === first }, { idempotencyKey: `move-rev-${id}` });
  }
  await st.transfers.create({ amount: p.amount - p.fee, currency: p.currency.toLowerCase(), destination: p.toAccount, source_transaction: charge.id, transfer_group: group, metadata: { booking_id: p.bookingId } },
    { idempotencyKey: `move-to-${p.bookingId}-${p.toAccount}` });
}
