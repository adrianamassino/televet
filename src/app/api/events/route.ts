import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase";
import { pageType, visitSource } from "@/lib/visit-source";

/**
 * POST — one event from the site (navigator.sendBeacon): a page seen or a conversion step.
 * No cookie, no IP, no visitor identifier is stored: only the visitor's country (two letters, given by the network),
 * the kind of device, and where the visit came from. Robots and calls from other sites are dropped.
 */
const NAMES = new Set(["page_view", "article_view", "cta_click", "booking_start", "booking_sent", "booking_paid"]);
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|monitor|curl|wget|python|scrapy|httpclient|fetch|axios|go-http|java\/|GPT|Claude|Perplexity|facebookexternalhit|WhatsApp/i;
const s = (v: unknown, n: number) => (typeof v === "string" && v ? v.slice(0, n) : null);
export async function POST(req: Request) {
  try {
    const ua = req.headers.get("user-agent") ?? "";
    if (!ua || BOT.test(ua)) return new NextResponse(null, { status: 204 });
    const origin = req.headers.get("origin") ?? req.headers.get("referer");
    if (origin) { try { if (new URL(origin).host !== new URL(req.url).host) return new NextResponse(null, { status: 204 }); } catch { return new NextResponse(null, { status: 204 }); } }
    const b = JSON.parse(await req.text()) as Record<string, unknown>;
    if (!NAMES.has(String(b.n))) return new NextResponse(null, { status: 204 });
    const path = s(b.path, 300), ref = s(b.ref, 80), us = s(b.us, 60), um = s(b.um, 60);
    const { channel, source } = visitSource(ref, us, um);
    const cc = (req.headers.get("cf-ipcountry") ?? "").toUpperCase();
    const w = Number(b.w), device = /ipad|tablet/i.test(ua) || (w >= 600 && w < 1000 && /android|mobile/i.test(ua)) ? "tablet" : /mobi|iphone|android/i.test(ua) ? "mobile" : "desktop";
    await adminClient().from("site_events").insert({ name: b.n, lang: s(b.lang, 8), country: s(b.country, 4), path, article: s(b.article, 200), placement: s(b.placement, 40), service: s(b.service, 20),
      visitor_country: /^[A-Z]{2}$/.test(cc) && cc !== "XX" ? cc : null, device, page_type: pageType(path), entry: b.entry === true, channel, source, ref_host: ref, utm_campaign: s(b.uc, 60), landing: s(b.landing, 300) });
  } catch { /* counting must never break the page */ }
  return new NextResponse(null, { status: 204 });
}
