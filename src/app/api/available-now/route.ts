import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase";
import { COUNTRIES } from "@/lib/countries";
import { clientPricer } from "@/lib/client-price";
import { nextSlot } from "@/lib/next-slot";

/**
 * GET ?country=FR — the earliest real free time for a video consultation (téléconseil / téléconsultation) in a country:
 * the vet, the time and the price the client pays. Computed by the same code as booking; kept 60 s in memory.
 */
type Hit = { slug: string; name: string; start: string; serviceId: string; price: number | null; currency: string | null } | null;
const CACHE = new Map<string, { at: number; hit: Hit }>();

async function earliest(cc: string): Promise<Hit> {
  const db = adminClient();
  const { data } = await db.from("practices")
    .select("id, slug, name, country, timezone, booking_enabled, commission_pct, commission_fixed_cents, services!inner(id, type, active, price_cents, currency, online_payment)")
    .eq("country", cc).eq("published", true).eq("services.type", "video").eq("services.active", true).limit(40);
  const list = (data ?? []).filter((p) => p.booking_enabled !== false);
  const found = await Promise.all(list.map(async (p) => ({ p, next: await nextSlot(p.id, p.timezone, "video").catch(() => null) })));
  const best = found.filter((x) => x.next).sort((a, b) => Date.parse(a.next!.start) - Date.parse(b.next!.start)).at(0);
  if (!best) return null;
  const svc = (best.p.services as { id: string; price_cents: number; currency: string; online_payment: boolean }[]).find((s) => s.id === best.next!.serviceId);
  const pricer = await clientPricer(db, best.p as never);
  return { slug: best.p.slug, name: best.p.name, start: best.next!.start, serviceId: best.next!.serviceId,
    price: svc ? (svc.online_payment ? pricer(svc.price_cents, null, svc.currency) : svc.price_cents) : null, currency: svc?.currency ?? null };
}

export async function GET(req: Request) {
  const cc = (new URL(req.url).searchParams.get("country") ?? "").toUpperCase();
  if (!COUNTRIES[cc]) return NextResponse.json({ hit: null }, { status: 400 });
  const c = CACHE.get(cc);
  let hit: Hit;
  if (c && Date.now() - c.at < 60_000) hit = c.hit;
  else { hit = await earliest(cc).catch(() => null); CACHE.set(cc, { at: Date.now(), hit }); }
  return NextResponse.json({ hit }, { headers: { "cache-control": "public, max-age=30, s-maxage=60" } });
}
