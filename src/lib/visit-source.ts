/**
 * Where a visit came from, from the referring site and the campaign tags of its first page (admin → Analytics).
 * `channel` is the family (search, ai, social, email, campaign, referral, direct), `source` the name shown in the tables.
 */
const SEARCH: [RegExp, string][] = [[/(^|\.)google\./, "Google"], [/(^|\.)bing\.com$/, "Bing"], [/duckduckgo\./, "DuckDuckGo"], [/(^|\.)yahoo\./, "Yahoo"], [/ecosia\.org$/, "Ecosia"], [/qwant\.com$/, "Qwant"], [/yandex\./, "Yandex"], [/brave\.com$/, "Brave"], [/startpage\.com$/, "Startpage"]];
const AI: [RegExp, string][] = [[/chatgpt\.com$|openai\.com$/, "ChatGPT"], [/claude\.ai$/, "Claude"], [/perplexity\.ai$/, "Perplexity"], [/gemini\.google\.com$/, "Gemini"], [/copilot\.microsoft\.com$/, "Copilot"], [/mistral\.ai$/, "Le Chat"], [/you\.com$/, "You.com"], [/phind\.com$/, "Phind"]];
const SOCIAL: [RegExp, string][] = [[/facebook\.com$|fb\.me$|fb\.com$/, "Facebook"], [/instagram\.com$/, "Instagram"], [/linkedin\.com$|lnkd\.in$/, "LinkedIn"], [/tiktok\.com$/, "TikTok"], [/(^|\.)t\.co$|twitter\.com$|(^|\.)x\.com$/, "X"], [/youtube\.com$|youtu\.be$/, "YouTube"], [/pinterest\./, "Pinterest"], [/whatsapp\.com$|wa\.me$/, "WhatsApp"], [/reddit\.com$/, "Reddit"], [/t\.me$|telegram\./, "Telegram"]];
const MAIL = /(^|\.)mail\.|outlook\.|gmail\.|webmail|orange\.fr$|laposte\.net$|libero\.it$/;
const find = (list: [RegExp, string][], h: string) => list.find(([re]) => re.test(h))?.[1];

export function visitSource(refHost: string | null, utmSource: string | null, utmMedium: string | null): { channel: string; source: string } {
  const h = (refHost ?? "").toLowerCase().replace(/^www\./, ""), us = (utmSource ?? "").toLowerCase().trim(), um = (utmMedium ?? "").toLowerCase().trim();
  // the AI assistants tag their links (utm_source=chatgpt.com) and often send no referring site: the tag is read first
  const tagged = us ? find(AI, us.replace(/^www\./, "")) ?? (/(chatgpt|openai)/.test(us) ? "ChatGPT" : /claude/.test(us) ? "Claude" : /perplexity/.test(us) ? "Perplexity" : /gemini/.test(us) ? "Gemini" : /copilot/.test(us) ? "Copilot" : undefined) : undefined;
  if (tagged) return { channel: "ai", source: tagged };
  if (h === "gemini.google.com") return { channel: "ai", source: "Gemini" };
  const ai = find(AI, h); if (ai) return { channel: "ai", source: ai };
  if (us) {
    if (/mail|newsletter/.test(um) || /brevo|resend|newsletter|mail/.test(us)) return { channel: "email", source: us.slice(0, 40) };
    if (/cpc|ppc|paid|ads/.test(um)) return { channel: "campaign", source: us.slice(0, 40) };
    const soc = find(SOCIAL, us.includes(".") ? us : `${us}.com`); if (soc) return { channel: "social", source: soc };
    return { channel: "campaign", source: us.slice(0, 40) };
  }
  if (!h) return { channel: "direct", source: "Diretto" };
  const se = find(SEARCH, h); if (se) return { channel: "search", source: se };
  const soc = find(SOCIAL, h); if (soc) return { channel: "social", source: soc };
  if (MAIL.test(h)) return { channel: "email", source: h.slice(0, 40) };
  return { channel: "referral", source: h.slice(0, 40) };
}

/** The kind of page, from its address (/fr/fr/blog/… → article). */
export function pageType(path: string | null): string {
  const p = (path ?? "").split("?")[0].split("/").filter(Boolean);
  const top = p[0] ?? "";
  if (top.length !== 2) return top === "booking" ? "booking" : top === "pro" || top === "vet" ? "pro" : top === "compte" || top === "account" ? "account" : top ? "other" : "home";
  const s = p[2];
  if (!s) return "home";
  if (s === "blog") return p[3] ? "article" : "blog";
  if (s === "recherche") return "search";
  if (s === "reserver") return "booking";
  if (s === "veterinaire") return "profile";
  if (s === "annuaire") return "directory";
  if (s === "compte") return "account";
  if (s === "pro" || s === "inscription-pro") return "pro";
  return "service";
}
