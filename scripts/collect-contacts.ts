/**
 * Contacts of vet clinics for the team's CRM, country by country:
 *  1. the e-mail a clinic has on OpenStreetMap (data © OpenStreetMap contributors, ODbL);
 *  2. else the contact address it publishes on its own website (src/lib/contact-harvest.ts says what we keep to:
 *     robots.txt obeyed, no address hidden behind an anti-robot protection, one site at a time and slowly).
 * The home page also tells whether the clinic offers home visits or telemedicine (labels "domicilio", "telemedicina").
 * Only for the countries of CRM_COLLECT (src/lib/crm-collect.ts): elsewhere a first e-mail needs consent.
 * Runs as a job of this repository (workflow "Collect clinic contacts", from main): the addresses go straight to the
 * CRM through /api/cron/crm-contacts, proven by the job's own short-lived token. The repository is public: nothing is
 * written to it, and the job's log shows counts only, never an address.
 * Usage: npx tsx scripts/collect-contacts.ts PT BE      (DRY=1: read and count, send nothing)
 */
import { byArea, type El } from "./fetch-osm";
import { emailsIn, hostOf, isGeneric, readSite, serviceTags, WEBMAIL, type Page } from "../src/lib/contact-harvest";
import { CRM_COLLECT } from "../src/lib/crm-collect";

const APP = (process.env.APP_URL || "https://televet.co").replace(/\/$/, ""), DRY = process.env.DRY === "1";
const UA = "TelevetBot/1.0 (+https://televet.co; contact@televet.co)";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** One page, read as text: 12 seconds at most, the first 400 KB, in the page's own character set. */
async function get(url: string): Promise<Page> {
  try {
    const r = await fetch(url, { headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml,text/plain;q=0.8" }, redirect: "follow", signal: AbortSignal.timeout(12000) });
    const type = r.headers.get("content-type") ?? "";
    if (!r.ok || !r.body || !/text\/|xhtml/i.test(type)) { await r.body?.cancel().catch(() => {}); return { ok: false, status: r.ok ? 415 : r.status, text: "", url: r.url }; }
    const reader = r.body.getReader(), chunks: Uint8Array[] = []; let n = 0;
    while (n < 400_000) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); n += value.length; }
    reader.cancel().catch(() => {});
    const bytes = Buffer.concat(chunks);
    const charset = /charset=["']?([\w-]+)/i.exec(type)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(bytes.subarray(0, 2000).toString("latin1"))?.[1] ?? "utf-8";
    let text: string; try { text = new TextDecoder(charset).decode(bytes); } catch { text = bytes.toString("utf8"); }
    return { ok: true, status: r.status, text, url: r.url };
  } catch { return { ok: false, status: 0, text: "", url }; }
}

async function token(): Promise<string> {
  const r = await fetch(`${process.env.ACTIONS_ID_TOKEN_REQUEST_URL}&audience=televet-cron`, { headers: { authorization: `bearer ${process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}` } });
  if (!r.ok) throw new Error(`job token: HTTP ${r.status}`);
  return ((await r.json()) as { value: string }).value;
}

/** ref: the clinic on the map ("node/123"), so that the site can take the town from the directory when the map gives none. */
type Row = { email: string; organization: string; city?: string; phone?: string; ref?: string; tags: string[] };
async function send(country: string, source: string, rows: Row[]) {
  const sum = { received: 0, added: 0, updated: 0, known: 0 };
  for (let i = 0; i < rows.length; i += 300) {
    const r = await fetch(`${APP}/api/cron/crm-contacts`, { method: "POST", headers: { authorization: `Bearer ${await token()}`, "content-type": "application/json" }, body: JSON.stringify({ country, source, rows: rows.slice(i, i + 300) }), signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw new Error(`CRM: HTTP ${r.status} ${(await r.text()).replace(/[^\s@]+@[^\s@]+/g, "…").slice(0, 160)}`);
    const j = (await r.json()) as typeof sum;
    for (const k of Object.keys(sum) as (keyof typeof sum)[]) sum[k] += j[k] ?? 0;
  }
  return sum;
}

async function country(cc: string) {
  const rule = CRM_COLLECT[cc];
  if (!rule) { console.log(`${cc}: not open to collection (a first e-mail needs consent there, or the country was not decided yet): skipped`); return; }
  const vets = (await byArea(cc, `nwr["amenity"="veterinary"]`)).filter((e: El) => e.tags?.name);
  const fromMap: Row[] = [], toRead: { name: string; city?: string; phone?: string; ref: string; site: string; mail?: string }[] = [];
  for (const e of vets) {
    const t = e.tags!, name = t.name.trim().slice(0, 160), city = t["addr:city"]?.trim() || undefined, phone = (t.phone ?? t["contact:phone"])?.trim() || undefined;
    const site = (t.website ?? t["contact:website"])?.trim().split(/[;\s]/)[0], ref = `${e.type}/${e.id}`;
    const mail = emailsIn(`${t.email ?? ""} ${t["contact:email"] ?? ""}`).find((m) => !rule.genericOnly || (isGeneric(m) && !WEBMAIL.test(m.split("@")[1])));
    // a clinic with an address on the map and a site: the site is still read, for the two service labels
    if (site && hostOf(site)) toRead.push({ name, city, phone, ref, site, mail });
    else if (mail) fromMap.push({ email: mail, organization: name, city, phone, ref, tags: ["clinica", "osm", ...serviceTags(name)] });
  }
  console.log(`${cc}: ${vets.length} clinics on the map, ${fromMap.length + toRead.filter((c) => c.mail).length} with an e-mail there, ${toRead.length} with a website to read`);

  // one site at a time per host, a few hosts at once; a host shared by many clinics (a group) is read for its first 40
  const byHost = new Map<string, typeof toRead>();
  for (const c of toRead) { const h = hostOf(c.site)!; (byHost.get(h) ?? byHost.set(h, []).get(h)!).push(c); }
  const hosts = [...byHost.values()], robots = new Map<string, string | null>(), fromSites: Row[] = [];
  let read = 0, closed = 0, unreachable = 0, pages = 0, next = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (next < hosts.length) {
      const list = hosts[next++];
      for (const [i, c] of list.entries()) {
        const r = i < 40 ? await readSite(c.site, c.name, get, { genericOnly: rule.genericOnly, pause: () => wait(1200), robots }) : { email: null, tags: serviceTags(c.name), pages: 0, blocked: false, unreachable: false };
        pages += r.pages; if (r.unreachable) unreachable++; else if (r.blocked) closed++;
        if (c.mail) fromMap.push({ email: c.mail, organization: c.name, city: c.city, phone: c.phone, ref: c.ref, tags: ["clinica", "osm", ...r.tags] });
        else if (r.email) fromSites.push({ email: r.email, organization: c.name, city: c.city, phone: c.phone, ref: c.ref, tags: ["clinica", "sito", ...r.tags] });
        if (++read % 250 === 0) console.log(`${cc}: ${read}/${toRead.length} sites read`);
        if (i < 40) await wait(1200);
      }
    }
  }));
  const seen = new Set<string>(), once = (rows: Row[]) => rows.filter((r) => !seen.has(r.email) && seen.add(r.email));
  const mapRows = once(fromMap), siteRows = once(fromSites), all = [...mapRows, ...siteRows], count = (tag: string) => all.filter((r) => r.tags.includes(tag)).length;
  console.log(`${cc}: ${read} sites read (${pages} pages; ${closed} closed to robots, ${unreachable} not answering); ${mapRows.length} addresses from the map, ${siteRows.length} more from the sites; home visits ${count("domicilio")}, telemedicine ${count("telemedicina")}`);
  if (DRY) { console.log(`${cc}: dry run, nothing sent (${all.length} contacts)`); return; }
  const a = await send(cc, "OpenStreetMap (contatto pubblicato dalla clinica)", mapRows), b = await send(cc, "Sito web della clinica", siteRows);
  console.log(`${cc}: CRM — ${a.added + b.added} new contacts, ${a.known + b.known} already there (${a.updated + b.updated} with new labels)`);
}

(async () => {
  const failed: string[] = [];
  for (const cc of process.argv.slice(2).map((x) => x.toUpperCase())) {
    try { await country(cc); } catch (e) { failed.push(cc); console.error(`${cc}: ${(e as Error).message.replace(/[^\s@]+@[^\s@]+/g, "…")}`); }
    await wait(5000);
  }
  if (failed.length) { console.error(`not collected: ${failed.join(" ")}`); process.exit(1); }
})().catch((e) => { console.error((e as Error).message); process.exit(1); });
