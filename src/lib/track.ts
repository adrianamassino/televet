"use client";
/**
 * Conversion counting, first-party: article read → button click → booking started → booking sent / paid.
 * The article a visit started from is kept in sessionStorage (this tab only, gone when it closes) so that a booking
 * can be credited to it. No cookie, no identifier, no personal data. Plausible receives the same events when set up.
 */
const KEY = "tv_article";
export type EventName = "article_view" | "cta_click" | "booking_start" | "booking_sent" | "booking_paid";
export function sourceArticle(): string | null { try { return sessionStorage.getItem(KEY); } catch { return null; } }
export function setSourceArticle(slug: string) { try { if (!sessionStorage.getItem(KEY)) sessionStorage.setItem(KEY, slug); } catch { /* private mode */ } }
export function track(n: EventName, extra: { placement?: string; service?: string; article?: string } = {}) {
  if (typeof window === "undefined") return;
  const [, lang, country] = window.location.pathname.split("/");
  const body = JSON.stringify({ n, lang, country, path: window.location.pathname.slice(0, 300), article: extra.article ?? sourceArticle(), placement: extra.placement, service: extra.service });
  try { if (!navigator.sendBeacon?.("/api/events", body)) fetch("/api/events", { method: "POST", body, keepalive: true }); } catch { /* ignore */ }
  const w = window as unknown as { plausible?: (e: string, o?: { props: Record<string, string> }) => void };
  try { w.plausible?.(n, { props: { lang: lang ?? "", article: extra.article ?? sourceArticle() ?? "", placement: extra.placement ?? "" } }); } catch { /* ignore */ }
}
