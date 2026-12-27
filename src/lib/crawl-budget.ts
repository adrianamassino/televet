/**
 * A page budget for crawlers that announce themselves.
 *
 * On 27/12/2026 one crawler loaded 300 to 450 pages a minute for hours. Each page is built by the server, so a crawler in
 * a hurry costs server time and slows the site for the people using it. Above its budget a crawler is told to come back
 * later (HTTP 429 with Retry-After), which is the standard way to ask for a slower pace: nothing is blocked, the pages
 * stay open to it, and the well-behaved ones slow down by themselves.
 *
 * Never slowed: the search engines that bring clients, link previews (a link shared in a chat), and the programs that
 * fetch ONE page because a person asked an AI assistant a question ("…-User").
 *
 * The count is kept per server instance: it is a brake, not an exact meter.
 */
export const CRAWL_WINDOW_MS = 10_000;
export const CRAWL_MAX_PAGES = 6;          // per crawler, per window, per server instance: about 36 pages a minute
export const CRAWL_RETRY_AFTER_S = 60;

const NEVER_SLOWED = /googlebot|google-inspectiontool|googleother|adsbot-google|mediapartners-google|google-site-verification|bingbot|bingpreview|applebot|duckduckbot|qwantbot|-user[\/;) ]|-user$|facebookexternalhit|whatsapp|telegrambot|twitterbot|linkedinbot|slackbot|discordbot|pinterest|skypeuripreview/i;
// a crawler writes its name with a version or a semicolon after it ("ShapBot/0.1.0", "PetalBot;"); a phone model such as "CUBOT KINGKONG" does not
// …and a few crawlers are named without any of those words: they are listed as they were seen (27/12/2026)
const NAME = /(?:meta-externalagent|epochal-search|[a-z0-9_.-]*(?:bot|crawler|spider|scraper|slurp|fetcher|archiver|indexer)[a-z0-9_-]*)(?=[\/;])/i;

/** The crawler's own name ("shapbot", "amazonbot"…), or null for a browser, an app, a search engine or an assistant. */
export function crawlerName(userAgent: string | null | undefined): string | null {
  const ua = userAgent ?? "";
  if (!ua || NEVER_SLOWED.test(ua)) return null;
  const m = NAME.exec(ua);
  return m ? m[0].toLowerCase().slice(0, 40) : null;
}

const SEEN = new Map<string, { start: number; pages: number }>();

/** True when this crawler has used its budget for the current window. Counts the request. */
export function overCrawlBudget(userAgent: string | null | undefined, now: number = Date.now()): boolean {
  const name = crawlerName(userAgent);
  if (!name) return false;
  let w = SEEN.get(name);
  if (!w || now - w.start >= CRAWL_WINDOW_MS) {
    if (SEEN.size > 500) SEEN.clear();     // never grows without bound
    w = { start: now, pages: 0 }; SEEN.set(name, w);
  }
  w.pages++;
  return w.pages > CRAWL_MAX_PAGES;
}

/** For tests. */
export function forgetCrawlers(): void { SEEN.clear(); }
