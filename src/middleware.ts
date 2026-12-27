import { NextResponse, type NextRequest } from "next/server";

/**
 * One address per page: /fr/FR/… and /FR/fr/… are the same pages as /fr/fr/…, so they are sent there for good (308).
 * Crawlers had found the upper-case form and were walking the whole site a second time under it (27/12/2026).
 */
export function middleware(req: NextRequest) {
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
