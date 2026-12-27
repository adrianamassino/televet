import { NextResponse, type NextRequest } from "next/server";
import { CRAWL_RETRY_AFTER_S, overCrawlBudget } from "@/lib/crawl-budget";

/**
 * One address per page: /fr/FR/… and /FR/fr/… are the same pages as /fr/fr/…, so they are sent there for good (308).
 * Crawlers had found the upper-case form and were walking the whole site a second time under it (27/12/2026).
 *
 * A crawler that loads pages faster than its budget is asked to come back later, before any page is built for it
 * (see crawl-budget.ts): nothing is blocked, and search engines, link previews and AI assistants are never slowed.
 */
export function middleware(req: NextRequest) {
  if (overCrawlBudget(req.headers.get("user-agent")))
    return new NextResponse("Too many pages at once. Please slow down and come back later.\n", { status: 429, headers: { "Retry-After": String(CRAWL_RETRY_AFTER_S), "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });
  const m = /^\/([A-Za-z]{2})\/([A-Za-z]{2})(\/.*)?$/.exec(req.nextUrl.pathname);
  if (!m) return NextResponse.next();
  const lang = m[1].toLowerCase(), country = m[2].toLowerCase();
  if (lang === m[1] && country === m[2]) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = `/${lang}/${country}${m[3] ?? ""}`;
  return NextResponse.redirect(url, 308);
}

// pages only: files, the API and Next's own paths never start with /xx/YY
export const config = { matcher: ["/((?!_next/|api/|blog/|brand/|photos/|illus/|decor/|ocr/|cdn-cgi/|favicon|robots|sitemap|llms).*)"] };
