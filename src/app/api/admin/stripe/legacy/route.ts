import { adminClient, handle, HttpError, json } from "@/lib/supabase";
import { requireStaff } from "@/lib/admin";
import { audit } from "@/lib/admin-data";
import { statusFromAccount, stripe } from "@/lib/payments/stripe";

/**
 * Clinics imported from the old site keep the Stripe account they had connected there.
 * GET  → what is waiting (clinic, already linked or not).
 * POST → asks Stripe about each waiting account with the platform key: when Stripe knows it, the clinic is linked with its
 *        real status; when Stripe refuses (account of another platform, deleted…), the clinic is left as is and will onboard again.
 * Nothing is charged or changed on Stripe: accounts are only read.
 */
type Row = { practice_id: string; name: string; account_id: string; linked: boolean };
const rows = async () => { const { data, error } = await adminClient().rpc("admin_legacy_stripe"); if (error) throw new HttpError(500, error.message); return (data ?? []) as Row[]; };

export const GET = handle(async (req) => { await requireStaff(req); const r = await rows(); return json({ waiting: r.filter((x) => !x.linked).length, linked: r.filter((x) => x.linked).length, key: !!process.env.STRIPE_SECRET_KEY, live: (process.env.STRIPE_SECRET_KEY ?? "").startsWith("sk_live") || (process.env.STRIPE_SECRET_KEY ?? "").startsWith("rk_live") }); });

export const POST = handle(async (req) => {
  const staff = await requireStaff(req);
  if (!process.env.STRIPE_SECRET_KEY) throw new HttpError(409, "STRIPE_SECRET_KEY is not set");
  const db = adminClient(), out: { name: string; ok: boolean; status?: string; error?: string }[] = [];
  for (const r of (await rows()).filter((x) => !x.linked)) {
    try {
      const a = await stripe().accounts.retrieve(r.account_id), status = statusFromAccount(a);
      const { error } = await db.from("practices").update({ stripe_account_id: a.id, stripe_status: status }).eq("id", r.practice_id);
      if (error) throw new Error(error.message);
      out.push({ name: r.name, ok: true, status });
    } catch (e) { out.push({ name: r.name, ok: false, error: (e as Error).message.slice(0, 160) }); }
  }
  await audit(db, staff.email ?? staff.id, "link_legacy_stripe", { type: "stripe", label: `${out.filter((x) => x.ok).length}/${out.length}` }, { results: out });
  return json({ results: out });
});
