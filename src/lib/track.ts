"use client";
/**
 * First-party counting: pages seen, then article read → button click → booking started → booking sent / paid.
 * What a visit started from is kept in sessionStorage (this tab only, gone when it closes): the article, and the visit's
 * origin (where it came from, campaign tags, first page) so that a booking can be credited to them.
 * No cookie, no visitor identifier, no personal data. Plausible receives the same events when set up.
 */
const KEY = "tv_article", VISIT = "tv_visit";
export type EventName = "page_view" | "article_view" | "cta_click" | "booking_start" | "booking_sent" | "booking_paid";
export function sourceArticle(): string | null { try { return sessionStorage.getItem(KEY); } catch { return null; } }
export function setSourceArticle(slug: string) { try { if (!sessionStorage.getItem(KEY)) sessionStorage.setItem(KEY, slug); } catch { /* private mode */ } }

type Visit = { ref: string; us: string; um: string; uc: string; landing: string };
let memo: Visit | null = null; // private mode: sessionStorage may refuse, the visit then lives as long as the page
/** The origin of this visit, written once at its first page. `fresh` is true only on that first call. */
function visit(): { v: Visit; fresh: boolean } {
  try { const s = sessionStorage.getItem(VISIT); if (s) return { v: JSON.parse(s) as Visit, fresh: false }; } catch { /* below */ }
  if (memo) return { v: memo, fresh: false };
  let ref = "";
  try { const h = document.referrer ? new URL(document.referrer).hostname : ""; if (h && h !== window.location.hostname) ref = h.slice(0, 80); } catch { /* no referrer */ }
  const q = new URLSearchParams(window.location.search), g = (k: string) => (q.get(k) ?? "").slice(0, 60);
  const v: Visit = { ref, us: g("utm_source"), um: g("utm_medium"), uc: g("utm_campaign"), landing: window.location.pathname.slice(0, 300) };
  memo = v;
  try { sessionStorage.setItem(VISIT, JSON.stringify(v)); } catch { /* private mode */ }
  return { v, fresh: true };
}

export function track(n: EventName, extra: { placement?: string; service?: string; article?: string } = {}) {
  if (typeof window === "undefined") return;
  const [, lang, country] = window.location.pathname.split("/");
  const { v, fresh } = visit();
  const body = JSON.stringify({ n, lang, country, path: window.location.pathname.slice(0, 300), article: extra.article ?? sourceArticle(), placement: extra.placement, service: extra.service,
    ref: v.ref, us: v.us, um: v.um, uc: v.uc, landing: v.landing, entry: n === "page_view" && fresh, w: window.innerWidth });
  try { if (!navigator.sendBeacon?.("/api/events", body)) fetch("/api/events", { method: "POST", body, keepalive: true }); } catch { /* ignore */ }
  if (n === "page_view") return; // Plausible counts pages by itself
  const w = window as unknown as { plausible?: (e: string, o?: { props: Record<string, string> }) => void };
  try { w.plausible?.(n, { props: { lang: lang ?? "", article: extra.article ?? sourceArticle() ?? "", placement: extra.placement ?? "" } }); } catch { /* ignore */ }
}
