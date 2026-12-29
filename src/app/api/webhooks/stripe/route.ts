import type Stripe from "stripe";
import { adminClient } from "@/lib/supabase";
import { statusFromAccount, stripe } from "@/lib/payments/stripe";
import { markAuthorized } from "@/lib/payments/sync";

export async function POST(req: Request) {
  const sig = req.headers.get("stripe-signature") ?? "";
  // Stripe signs platform events (payments) and Connect events (account.updated of connected accounts) with different secrets.
  const body = await req.text();
  const secrets = [process.env.STRIPE_WEBHOOK_SECRET, process.env.STRIPE_CONNECT_WEBHOOK_SECRET].filter((x): x is string => !!x);
  let event: Stripe.Event | null = null;
  // constructEventAsync: the signature check that works on every runtime (on Cloudflare Workers the synchronous one throws)
  for (const secret of secrets) { try { event = await stripe().webhooks.constructEventAsync(body, sig, secret); break; } catch { /* try the next secret */ } }
  if (!event) return new Response("bad signature", { status: 400 });
  const db = adminClient();
  switch (event.type) {
    case "account.updated": {
      const a = event.data.object;
      await db.from("practices").update({ stripe_status: statusFromAccount(a) }).eq("stripe_account_id", a.id);
      break;
    }
    case "payment_intent.amount_capturable_updated":
      await markAuthorized(event.data.object.id);   // shared with the direct check (src/lib/payments/sync.ts)
      break;
    case "payment_intent.succeeded":
      await db.from("bookings").update({ payment_status: "captured" }).eq("payment_ref", event.data.object.id); break;
    case "payment_intent.payment_failed":
      // A refused card is not the end: the client can try another one on the same page. The booking keeps its time for a while
      // and is released by expireUnpaid() if no payment succeeds.
      break;
    case "charge.refunded":
      if (typeof event.data.object.payment_intent === "string")
        await db.from("bookings").update({ payment_status: "refunded" }).eq("payment_ref", event.data.object.payment_intent);
      break;
  }
  return new Response("ok");
}
