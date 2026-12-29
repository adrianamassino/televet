import { amounts, resolveRule } from "@/lib/commission";
import { kept } from "@/lib/kept";

type Db = { from: (t: string) => any };
/** Prices as the CLIENT sees them: the vet's price + the fixed Televet fee when the rule is a fixed fee (percentages come out of the vet's price, so the client price is unchanged). */
export async function clientPricer(db: Db, practice: { country: string; commission_pct?: number | null; commission_fixed_cents?: number | null }) {
  // one read per country every minute (it was one per vet on every page), and the last known rule if the database does not answer
  const c = await kept(`country-rule:${practice.country}`, 60_000, async () => {
    const { data, error } = await db.from("countries").select("default_commission_pct, default_commission_fixed_cents").eq("code", practice.country).maybeSingle();
    if (error) throw new Error(error.message);
    return data as { default_commission_pct: number | string | null; default_commission_fixed_cents: number | null } | null;
  }, { staleMs: 30 * 60_000, shared: true }).catch(() => null);
  return (priceCents: number, vet: { commission_pct?: number | null; commission_fixed_cents?: number | null } | null | undefined, currency: string) =>
    amounts(priceCents, resolveRule({ practitioner: vet ? { pct: vet.commission_pct, fixed: vet.commission_fixed_cents } : null, practice: { pct: practice.commission_pct, fixed: practice.commission_fixed_cents }, country: { pct: c?.default_commission_pct, fixed: c?.default_commission_fixed_cents } }), currency).total;
}
