import { NextResponse } from "next/server";
import { liveFloors } from "@/lib/real-prices";

export const dynamic = "force-dynamic";

/**
 * GET — the lowest price a client pays per country for a video consultation and a home visit, read from the vets'
 * agendas (the same figures the pages announce). Read every hour by .github/workflows/prices.yml: when one changes,
 * the site is published again so the pages built ahead follow. Answers 503, never an empty list, when the agendas
 * cannot be read: "unknown" must not be mistaken for "no price".
 */
export async function GET() {
  try { return NextResponse.json(await liveFloors(), { headers: { "cache-control": "public, max-age=300" } }); }
  catch { return NextResponse.json({ error: "prices_unavailable" }, { status: 503, headers: { "cache-control": "no-store" } }); }
}
