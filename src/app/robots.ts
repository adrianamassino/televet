import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { CANONICAL_HOST, INDEXABLE, SITE } from "@/lib/seo";

/**
 * Private pages (account, dashboard, booking, search) carry a "noindex" tag instead of being blocked here:
 * a crawler has to be able to open them to see that tag. Only technical paths and search parameters are blocked.
 * Filtered search results (/recherche?type=…&sp=…&lang=…) are blocked too: every combination is a new address for a
 * crawler, each one costs a full availability computation, and none of them is meant to be indexed.
 */
/** robots.txt for the address the visitor used. Only https://televet.co opens the site to crawlers: a test address
 *  (workers.dev, a preview, localhost, www before its redirect) answers "Disallow: /", even with the production build. */
export function robotsFor(host: string): MetadataRoute.Robots {
  const asked = host.split(",")[0].trim().toLowerCase().replace(/:\d+$/, "");
  if (!INDEXABLE || asked !== new URL(CANONICAL_HOST).host) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/visio/", "/auth/", "/m/", "/booking/", "/*?*sort=", "/*/recherche?"] }],
    sitemap: `${SITE}/sitemap_index.xml`,
  };
}

/** Answered per request, by the address asked. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const h = await headers();
  return robotsFor(h.get("x-forwarded-host") ?? h.get("host") ?? "");
}
