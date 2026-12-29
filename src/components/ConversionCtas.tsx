"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ctaCopy } from "@/lib/cta-copy";
import { setSourceArticle, track } from "@/lib/track";

const ZERO = new Set(["CLP", "JPY", "KRW", "MGA"]);
type Hit = { slug: string; name: string; start: string; serviceId: string; price: number | null; currency: string | null } | null;

/** Fixed button at the bottom of the phone screen, on public pages (not while booking, not in the pro or account areas). */
export function StickyCta({ lang, country }: { lang: string; country: string }) {
  const path = usePathname() ?? "";
  if (/\/(reserver|pro|compte|bienvenue)(\/|$)/.test(path)) return null;
  const t = ctaCopy(lang, country);
  return <a className="sticky-cta" href={`/${lang}/${country}/recherche?type=video&when=today`} onClick={() => track("cta_click", { placement: "sticky", service: "video" })}>{t.sticky}</a>;
}

/** Counts the article read, remembers it for the visit, and counts clicks on its buttons. */
export function ArticleTracker({ slug }: { slug: string }) {
  useEffect(() => {
    setSourceArticle(slug); track("article_view", { article: slug });
    const on = (e: MouseEvent) => { const a = (e.target as HTMLElement).closest?.("main a.btn, main a[data-cta]") as HTMLAnchorElement | null; if (a && !a.closest(".avail-now")) track("cta_click", { placement: a.dataset.cta ?? "article" }); };
    document.addEventListener("click", on); return () => document.removeEventListener("click", on);
  }, [slug]);
  return null;
}

/** "Available now": the earliest real free video time in this country, with the vet and the price; a link to book it. */
export function AvailableNow({ lang, country }: { lang: string; country: string }) {
  const t = ctaCopy(lang, country), [hit, setHit] = useState<Hit | undefined>(undefined);
  useEffect(() => { fetch(`/api/available-now?country=${country.toUpperCase()}`).then((r) => r.json()).then((j) => setHit(j.hit ?? null)).catch(() => setHit(null)); }, [country]);
  const base = `/${lang}/${country}`, loc = `${lang}-${country.toUpperCase()}`;
  const when = (iso: string) => {
    const d = new Date(iso), now = new Date(), day = (x: Date) => x.toDateString();
    const hm = new Intl.DateTimeFormat(loc, { hour: "2-digit", minute: "2-digit" }).format(d);
    if (day(d) === day(now)) return `${t.today} ${hm}`;
    const tm = new Date(now); tm.setDate(now.getDate() + 1);
    if (day(d) === day(tm)) return `${t.tomorrow} ${hm}`;
    return new Intl.DateTimeFormat(loc, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(d);
  };
  const money = (c: number, cur: string) => { try { return new Intl.NumberFormat(loc, { style: "currency", currency: cur, maximumFractionDigits: 0 }).format(ZERO.has(cur) ? c : c / 100); } catch { return ""; } };
  const soon = !!hit && Date.parse(hit.start) - Date.now() < 3 * 3600_000; // "now" only when it really is within 3 hours
  if (hit === undefined) return <aside className="avail-now is-loading" aria-busy="true"><p className="avail-t">{t.title}</p><p>…</p></aside>;
  return (
    <aside className="avail-now" aria-label={t.title}>
      <p className="avail-t">{soon && <span className="avail-dot" aria-hidden="true" />}{soon || !hit ? t.title : t.next}</p>
      {hit ? <>
        <p className="avail-when">{t.at(hit.name, when(hit.start))}{hit.price != null && hit.currency ? ` ${t.from[0].toUpperCase()}${t.from.slice(1)} ${money(hit.price, hit.currency)}.` : ""}</p>
        <a className="btn" href={`${base}/reserver/${hit.slug}?service=${hit.serviceId}&at=${encodeURIComponent(hit.start)}`} onClick={() => track("cta_click", { placement: "available_now", service: "video" })}>{t.book}</a>
      </> : <>
        <p className="avail-when">{t.none}</p>
        <a className="btn" href={`${base}/recherche?type=video`} onClick={() => track("cta_click", { placement: "available_now", service: "video" })}>{t.noneBtn}</a>
      </>}
      <p className="avail-note">{t.note}</p>
    </aside>
  );
}
