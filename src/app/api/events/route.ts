import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase";

/** POST — one conversion event from the site (navigator.sendBeacon). No cookie, no IP, no personal data is stored. */
const NAMES = new Set(["article_view", "cta_click", "booking_start", "booking_sent", "booking_paid"]);
const s = (v: unknown, n: number) => (typeof v === "string" && v ? v.slice(0, n) : null);
export async function POST(req: Request) {
  try {
    const b = JSON.parse(await req.text()) as Record<string, unknown>;
    if (!NAMES.has(String(b.n))) return new NextResponse(null, { status: 204 });
    await adminClient().from("site_events").insert({ name: b.n, lang: s(b.lang, 8), country: s(b.country, 4), path: s(b.path, 300), article: s(b.article, 200), placement: s(b.placement, 40), service: s(b.service, 20) });
  } catch { /* counting must never break the page */ }
  return new NextResponse(null, { status: 204 });
}
