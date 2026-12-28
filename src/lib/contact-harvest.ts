/**
 * Reading the contact address a clinic publishes on its own website, for the team's CRM (scripts/collect-contacts.ts).
 * Pure functions, tested. Lines we keep to:
 *  - only the clinic's own site, and only if its robots.txt lets a robot read the page;
 *  - only an address written in clear: one hidden behind an anti-robot protection is left alone, on purpose;
 *  - never an address meant for something else (privacy officer, webmaster, automatic senders, careers).
 */
const ADDRESS = /[a-z0-9][a-z0-9._%+-]{0,63}@[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?)+/gi;
const FILE_END = /\.(png|jpe?g|gif|webp|svg|avif|css|js|ico|woff2?|ttf|pdf)$/i;
/** Placeholders and technical senders that sit in page code and are nobody's contact address. */
const NOT_A_CONTACT = /(^|\.)(example\.(com|org|net)|domain\.com|domaine\.(com|fr)|email\.com|mail\.com|votredomaine\.[a-z]+|yourdomain\.[a-z]+|sentry\.io|sentry-next\.wixpress\.com|wixpress\.com|wix\.com|godaddy\.com|schema\.org|w3\.org|googleapis\.com|gstatic\.com|cloudflare\.com|jsdelivr\.net)$/i;
const NOT_FOR_US = /^(no-?reply|ne-?pas-?repondre|nao-?responda|donotreply|mailer-daemon|postmaster|abuse|webmaster|hostmaster|dpo|rgpd|gdpr|privacy|privacidade|datenschutz|legal|juridique|recrutement|recruitment|jobs|careers|carrieres|rh|hr|press|presse|compta|comptabilite|facturation|billing|invoice|newsletter|bounce|unsubscribe)(\+|$|[._-])/i;
export const WEBMAIL = /^(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|icloud|me|aol|orange|wanadoo|free|sfr|neuf|bbox|laposte|gmx|web|t-online|libero|virgilio|tiscali|alice|proton|protonmail|skynet|telenet|proximus|sapo|uol|bol|terra|ig|yandex)\.[a-z.]+$/i;
/** Local parts that name a desk, not a person. */
const GENERIC = /^(contact|contacts|contacto|contato|contatti|info|infos|information|accueil|bonjour|hello|hola|ola|cabinet|clinique|clinica|clinic|veterinaire|veterinaires|veterinario|veterinaria|veto|vet|vets|secretariat|secretaria|recepcao|recepcion|reception|atendimento|geral|office|mail|email|courrier|praxis|kontakt|tierarzt|tierarztpraxis|dierenarts|dierenartsen|praktijk|onthaal|rdv|rendezvous|agenda|enquiries|team|equipe|equipa)$/i;

/** The addresses written in clear in a page: mailto links first, then the text. Lower-cased, each once. */
export function emailsIn(html: string): string[] {
  const out: string[] = [], seen = new Set<string>();
  const add = (raw: string) => {
    const e = raw.trim().toLowerCase().replace(/^[._%+-]+/, "").replace(/[.,;:]+$/, "");
    const [local, host] = e.split("@");
    if (!local || !host || e.length > 80 || seen.has(e)) return;
    if (FILE_END.test(e) || NOT_A_CONTACT.test(host) || NOT_FOR_US.test(local) || /^[0-9a-f]{20,}$/.test(local)) return;
    seen.add(e); out.push(e);
  };
  for (const m of html.matchAll(/href\s*=\s*["']\s*mailto:([^"'?#\s>]+)/gi)) { let v = m[1]; try { v = decodeURIComponent(v); } catch { /* kept as written */ } for (const one of v.split(/[,;]/)) if (one.match(ADDRESS)) add(one.match(ADDRESS)![0]); }
  const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/gi, " ");
  for (const m of text.matchAll(ADDRESS)) add(m[0]);
  return out;
}

export const hostOf = (url: string): string | null => { try { return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.toLowerCase().replace(/^www\./, ""); } catch { return null; } };
const onSite = (email: string, host: string) => { const d = email.split("@")[1]; return d === host || d.endsWith(`.${host}`) || host.endsWith(`.${d}`); };
export const isGeneric = (email: string) => GENERIC.test(email.split("@")[0]);

/**
 * The one address to keep for a clinic: a desk address on the clinic's own domain, else any address on its domain,
 * else a webmail address when it is the only one on the page (small practices often publish a Gmail address).
 * With `genericOnly` (countries where only impersonal addresses may be written to) nothing else than a desk address.
 */
export function pickEmail(emails: string[], site: string | null, o: { genericOnly?: boolean } = {}): string | null {
  const host = site ? hostOf(site) : null;
  const own = host ? emails.filter((e) => onSite(e, host)) : [];
  const desk = own.find(isGeneric) ?? (host ? null : emails.find((e) => isGeneric(e) && !WEBMAIL.test(e.split("@")[1])));
  if (desk) return desk;
  if (o.genericOnly) return null;
  if (own.length) return own[0];
  const mail = emails.filter((e) => WEBMAIL.test(e.split("@")[1]));
  return mail.length === 1 && emails.length === 1 ? mail[0] : null;
}

/** Up to two pages of the same site that are likely to hold the contact address. */
export function contactLinks(html: string, base: string): string[] {
  const host = hostOf(base), out: string[] = [];
  for (const m of html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]{0,120}?)<\/a>/gi)) {
    const label = m[2].replace(/<[^>]+>/g, " ");
    if (!/contact|kontakt|contatt|contacto|contato|impressum|mentions|coordonn|nous-trouver|infos-pratiques|about|chi-siamo|sobre|over-ons/i.test(`${m[1]} ${label}`)) continue;
    if (/^(mailto|tel|javascript|whatsapp|sms):/i.test(m[1].trim())) continue;
    let u: URL; try { u = new URL(m[1].trim(), base); } catch { continue; }
    if (!/^https?:$/.test(u.protocol) || hostOf(u.href) !== host) continue;
    u.hash = ""; if (!out.includes(u.href) && u.href.replace(/\/$/, "") !== base.replace(/\/$/, "")) out.push(u.href);
    if (out.length === 2) break;
  }
  return out;
}

/**
 * Whether robots.txt lets our robot read a path. Reads the group written for us (`televetbot`) when there is one,
 * else the group for everyone; the longest matching rule wins, as search engines do. No file, or an unreadable one: yes.
 */
export function robotsAllows(robots: string, path: string, agent = "televetbot"): boolean {
  const groups: { agents: string[]; rules: [boolean, string][] }[] = []; let cur: (typeof groups)[number] | null = null, lastWasAgent = false;
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim(), i = line.indexOf(":");
    if (i < 0) continue;
    const key = line.slice(0, i).trim().toLowerCase(), val = line.slice(i + 1).trim();
    if (key === "user-agent") { if (!cur || !lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur); } cur.agents.push(val.toLowerCase()); lastWasAgent = true; continue; }
    lastWasAgent = false;
    if (cur && (key === "disallow" || key === "allow") && val) cur.rules.push([key === "allow", val]);
  }
  const mine = groups.filter((g) => g.agents.some((a) => a !== "*" && agent.includes(a))), use = mine.length ? mine : groups.filter((g) => g.agents.includes("*"));
  let best: [boolean, number] = [true, -1];
  for (const g of use) for (const [allow, rule] of g.rules) {
    const re = new RegExp("^" + rule.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
    if (re.test(path) && (rule.length > best[1] || (rule.length === best[1] && allow))) best = [allow, rule.length];
  }
  return best[0];
}

const HOME_VISIT = /(v[ée]t[ée]rinaires?|consultations?|visites?|soins|urgences)\s+(v[ée]t[ée]rinaires?\s+)?[àa]\s+domicile|(veterinari[oa]s?|visitas?|consultas?|visite|atenci[oó]n|urgencias)\s+(veterinari[oa]s?\s+)?a\s+domicilio|(veterin[áa]ri[oa]s?|consultas?|atendimento|visitas?)\s+(veterin[áa]ri[oa]s?\s+)?(ao|a|em)\s+domic[íi]lio|hausbesuch|mobile[rn]?\s+tier[aä]rzt|tierarzt\s+mobil|dierenarts\s+aan\s+huis|huisbezoek|mobiele\s+dierenarts|wizyt[ay]\s+domow|home\s+visits?|house\s+calls?|mobile\s+vet/i;
const TELEMEDICINE = /t[ée]l[ée]\s?-?consult|t[ée]l[ée]\s?-?conseil|t[ée]l[ée]\s?-?m[ée]decine|telemedicin|teleconsul|tele-consul|video\s?-?consul|videosprechstunde|online[- ]sprechstunde|videoberatung|telegeneeskunde|telehealth|virtual\s+(vet\s+)?(visit|consult)|consulta\s+(veterinaria\s+)?(online|virtual)|consulta\s+por\s+v[íi]deo|teleporad/i;
/** The two services Televet puts forward, read from the clinic's name and from the text of its home page. */
export function serviceTags(name: string, pageText = ""): string[] {
  const text = `${name}\n${pageText.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/\s+/g, " ")}`;
  return [...(HOME_VISIT.test(text) ? ["domicilio"] : []), ...(TELEMEDICINE.test(text) ? ["telemedicina"] : [])];
}

export type Page = { ok: boolean; status: number; text: string; url: string };
/** blocked: the site was left alone (its robots.txt says no, or could not be read). unreachable: the server did not answer (robots.txt or home page). */
export type SiteRead = { email: string | null; tags: string[]; pages: number; blocked: boolean; unreachable: boolean };
/**
 * Reads one clinic's site: robots.txt first, then the home page, then at most two contact pages when the home page
 * shows no address. `get` fetches a page (the script gives the real one, the tests a fake one); `pause` waits between
 * two requests to the same site. A site whose robots.txt cannot be read because the server fails is left alone.
 */
export async function readSite(site: string, name: string, get: (url: string) => Promise<Page>, o: { genericOnly?: boolean; pause?: () => Promise<void>; robots?: Map<string, string | null> } = {}): Promise<SiteRead> {
  const out: SiteRead = { email: null, tags: serviceTags(name), pages: 0, blocked: false, unreachable: false };
  let home: URL; try { home = new URL(/^https?:\/\//i.test(site) ? site : `https://${site}`); } catch { return out; }
  if (!/^https?:$/.test(home.protocol) || !/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(home.hostname)) return out; // a public host name, never an address or a local name
  const cache = o.robots ?? new Map<string, string | null>();
  if (!cache.has(home.host)) {
    const r = await get(`${home.protocol}//${home.host}/robots.txt`);
    cache.set(home.host, r.ok ? r.text : r.status >= 500 || r.status === 0 || r.status === 429 ? null : "");
    await o.pause?.();
  }
  const robots = cache.get(home.host);
  const may = (u: URL) => robots != null && robotsAllows(robots, u.pathname + u.search);
  if (!may(home)) { out.blocked = true; out.unreachable = robots == null; return out; }
  const first = await get(home.href); out.pages++;
  if (!first.ok) { out.unreachable = first.status === 0 || first.status >= 500; return out; }
  out.tags = serviceTags(name, first.text);
  const found = emailsIn(first.text);
  out.email = pickEmail(found, home.href, o);
  if (out.email) return out;
  for (const link of contactLinks(first.text, first.url || home.href)) {
    const u = new URL(link);
    if (u.host !== home.host && hostOf(u.href) !== hostOf(home.href)) continue;
    if (!may(u)) continue;
    await o.pause?.();
    const p = await get(u.href); out.pages++;
    if (!p.ok) continue;
    found.push(...emailsIn(p.text).filter((e) => !found.includes(e)));
    out.email = pickEmail(found, home.href, o);
    if (out.email) break;
  }
  return out;
}
