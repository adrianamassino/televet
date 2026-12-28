/**
 * Team CRM: prospect contacts, e-mail campaigns with one follow-up, and each contact's history.
 * Sending is paced: a few e-mails per run, a daily ceiling (CRM_DAILY_CAP, default 250) under the providers' free allowances.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendEmail } from "./notify";

/** replied: the contact answered an e-mail; a person takes over (no automatic follow-up, which only goes to "contacted"). */
export const CRM_STATUS = ["new", "contacted", "replied", "interested", "signed_up", "not_interested", "unsubscribed", "bounced"] as const;
export type CrmStatus = (typeof CRM_STATUS)[number];
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const STOP: CrmStatus[] = ["unsubscribed", "bounced"];

export type ImportRow = { email: string; name?: string; organization?: string; phone?: string; city?: string; country?: string; tags?: string[] };
const HEAD: Record<string, keyof ImportRow> = {
  email: "email", "e-mail": "email", mail: "email", courriel: "email",
  name: "name", nom: "name", nome: "name", nombre: "name", contact: "name",
  organization: "organization", clinic: "organization", clinique: "organization", clinica: "organization", company: "organization", societe: "organization", "société": "organization", cabinet: "organization",
  phone: "phone", tel: "phone", telephone: "phone", "téléphone": "phone", telefono: "phone",
  city: "city", ville: "city", "città": "city", citta: "city", ciudad: "city",
  country: "country", pays: "country", paese: "country", pais: "country",
  tags: "tags", tag: "tags",
};

/** Pasted list or CSV (with or without a header row; separators , ; or tab) → contacts. Lines without an e-mail are counted as invalid. */
export function parseContacts(text: string): { rows: ImportRow[]; invalid: number } {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { rows: [], invalid: 0 };
  const sep = [";", "\t", ","].find((s) => lines[0].includes(s)) ?? ",";
  const cells = (l: string) => l.split(sep).map((c) => c.trim().replace(/^"|"$/g, "").trim());
  const first = cells(lines[0]).map((c) => c.toLowerCase());
  const header = first.some((c) => HEAD[c] === "email") && !EMAIL.test(lines[0]) ? first.map((c) => HEAD[c]) : null;
  const seen = new Set<string>(), rows: ImportRow[] = [];
  let invalid = 0;
  for (const l of header ? lines.slice(1) : lines) {
    const c = cells(l);
    const row: ImportRow = { email: "" };
    if (header) {
      header.forEach((k, i) => { if (!k || !c[i]) return; if (k === "tags") row.tags = c[i].split(/[|/]/).map((t) => t.trim().toLowerCase()).filter(Boolean); else row[k] = c[i]; });
    } else {
      const i = c.findIndex((x) => EMAIL.test(x));
      if (i >= 0) { row.email = c[i]; const rest = c.filter((x, j) => j !== i && x); if (rest[0]) row.name = rest[0]; if (rest[1]) row.organization = rest[1]; }
    }
    const m = (row.email || l).match(EMAIL);
    if (!m) { invalid++; continue; }
    row.email = m[0].toLowerCase();
    if (row.country) row.country = row.country.trim().toUpperCase().slice(0, 2);
    if (seen.has(row.email)) continue;
    seen.add(row.email); rows.push(row);
  }
  return { rows, invalid };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
type Contact = { id: string; email: string; name: string | null; organization: string | null; country: string | null; status: CrmStatus; tags: string[]; unsub_token: string };
const FOOT: Record<string, [string, string]> = {
  fr: ["Vous recevez ce message car votre adresse professionnelle est publique. Pour ne plus rien recevoir :", "se désinscrire"],
  it: ["Ricevi questo messaggio perché il tuo indirizzo professionale è pubblico. Per non ricevere più nulla:", "annulla l'iscrizione"],
  es: ["Recibes este mensaje porque tu dirección profesional es pública. Para no recibir nada más:", "darse de baja"],
  en: ["You receive this message because your professional address is public. To stop receiving these e-mails:", "unsubscribe"],
  pt: ["Recebe esta mensagem porque o seu e-mail profissional é público. Para deixar de receber:", "cancelar a subscrição"],
  "pt-BR": ["Você recebe esta mensagem porque seu e-mail profissional é público. Para não receber mais:", "cancelar a inscrição"],
  de: ["Sie erhalten diese Nachricht, weil Ihre berufliche E-Mail-Adresse öffentlich ist. Wenn Sie keine weiteren Nachrichten wünschen:", "abmelden"],
  pl: ["Otrzymujesz tę wiadomość, ponieważ Twój służbowy adres e-mail jest publiczny. Aby nie otrzymywać kolejnych:", "wypisz się"],
  nl: ["U ontvangt dit bericht omdat uw zakelijke e-mailadres openbaar is. Geen berichten meer ontvangen:", "uitschrijven"],
};
const footLang = (c: string | null) => (["FR", "BE", "CH", "MG"].includes(c ?? "") ? "fr" : c === "IT" ? "it" : ["ES", "MX", "AR", "UY", "CL", "CO", "PE", "EC", "BO", "VE", "PY", "CR", "PA", "DO", "GT", "HN", "SV", "NI", "PR"].includes(c ?? "") ? "es" : ["DE", "AT"].includes(c ?? "") ? "de" : c === "PT" ? "pt" : c === "BR" ? "pt-BR" : c === "PL" ? "pl" : c ? "en" : "fr");
export const appUrl = () => (process.env.APP_URL || "https://televet.co").replace(/\/$/, "");
export const unsubUrl = (token: string) => `${appUrl()}/api/crm/unsubscribe?t=${token}`;

/** Fills {{nome}} / {{clinica}} (also {{name}}, {{prenom}}, {{clinic}}…) and turns plain text into simple HTML with the unsubscribe line. */
export function renderMail(tpl: string, c: Pick<Contact, "name" | "organization" | "country" | "unsub_token">, withFooter = true) {
  const fill = (s: string) => s.replace(/\{\{\s*(nome|name|nom|prenom|prénom|nombre)\s*\}\}/gi, c.name ?? "").replace(/\{\{\s*(clinica|clinic|clinique|organization)\s*\}\}/gi, c.organization ?? "").replace(/[ \t]+([,.!?])/g, "$1");
  const [why, word] = FOOT[footLang(c.country)];
  const body = esc(fill(tpl)).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>').replace(/\n/g, "<br>");
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1f2937">${body}${withFooter ? `<p style="margin-top:28px;font-size:12px;color:#6b7280">Televet · <a href="https://televet.co">televet.co</a><br>${why} <a href="${unsubUrl(c.unsub_token)}">${word}</a>.</p>` : ""}</div>`;
}
export const fillSubject = (s: string, c: Pick<Contact, "name" | "organization">) => s.replace(/\{\{\s*(nome|name|nom|prenom|prénom|nombre)\s*\}\}/gi, c.name ?? "").replace(/\{\{\s*(clinica|clinic|clinique|organization)\s*\}\}/gi, c.organization ?? "").replace(/\s{2,}/g, " ").trim();

export async function addEvent(db: SupabaseClient, contactId: string, type: string, detail?: string | null, campaignId?: string | null) {
  await db.from("crm_events").insert({ contact_id: contactId, type, detail: detail ?? null, campaign_id: campaignId ?? null });
}

/**
 * Adds contacts that are not there yet (the e-mail address is the key) and, for the ones already known, only adds the
 * new labels and fills what was empty (town, phone, clinic): nothing already written, and never a contact's status or
 * history, is overwritten by an import. Every new contact gets an "imported" line in its history with where it came from.
 */
export async function importContacts(db: SupabaseClient, rows: ImportRow[], o: { country?: string | null; tags?: string[]; source?: string | null }) {
  const country = (o.country ?? "").toUpperCase().slice(0, 2) || null, source = o.source?.trim() || "import";
  const extra = (o.tags ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean);
  const existing = new Map<string, { id: string; tags: string[]; city: string | null; phone: string | null; organization: string | null }>();
  for (let i = 0; i < rows.length; i += 200) {
    const { data } = await db.from("crm_contacts").select("id, email, tags, city, phone, organization").in("email", rows.slice(i, i + 200).map((r) => r.email));
    for (const c of data ?? []) existing.set(c.email, c);
  }
  let added = 0, updated = 0;
  const fresh = rows.filter((r) => !existing.has(r.email)).map((r) => ({ email: r.email, name: r.name ?? null, organization: r.organization ?? null, phone: r.phone ?? null, city: r.city ?? null, country: r.country || country, tags: [...new Set([...(r.tags ?? []), ...extra])], source }));
  for (let i = 0; i < fresh.length; i += 500) {
    const { data, error } = await db.from("crm_contacts").insert(fresh.slice(i, i + 500)).select("id");
    if (error) throw new Error(error.message);
    added += data?.length ?? 0;
    if (data?.length) await db.from("crm_events").insert(data.map((c) => ({ contact_id: c.id, type: "imported", detail: o.source?.trim() || "Importazione" })));
  }
  for (const r of rows) {
    const e = existing.get(r.email);
    if (!e) continue;
    const tags = [...new Set([...(e.tags ?? []), ...(r.tags ?? []), ...extra])], newTags = tags.length !== (e.tags ?? []).length;
    const fill: Record<string, string> = {};
    for (const k of ["city", "phone", "organization"] as const) if (!e[k]?.trim() && r[k]?.trim()) fill[k] = r[k]!.trim();
    if (!newTags && !Object.keys(fill).length) continue;
    await db.from("crm_contacts").update({ ...(newTags ? { tags } : {}), ...fill }).eq("id", e.id);
    if (newTags) await addEvent(db, e.id, "imported", `Etichette aggiunte: ${tags.filter((t) => !(e.tags ?? []).includes(t)).join(", ")}`);
    updated++;
  }
  return { added, updated, known: existing.size };
}

/** Contacts whose e-mail now belongs to a registered clinic become "signed_up" (with the date in their history). */
export async function syncSignups(db: SupabaseClient): Promise<number> {
  const { data: cs } = await db.from("crm_contacts").select("id, email").is("practice_id", null).limit(5000);
  if (!cs?.length) return 0;
  const { data: ps } = await db.from("practices").select("id, name, email, created_at").not("email", "is", null).limit(5000);
  const P = new Map((ps ?? []).map((p) => [String(p.email).toLowerCase(), p]));
  let n = 0;
  for (const c of cs) {
    const p = P.get(c.email);
    if (!p) continue;
    await db.from("crm_contacts").update({ practice_id: p.id, status: "signed_up", updated_at: new Date().toISOString() }).eq("id", c.id);
    await addEvent(db, c.id, "signed_up", `Account creato: ${p.name} (${new Date(p.created_at).toLocaleDateString("it-IT")})`);
    n++;
  }
  return n;
}

type Campaign = { id: string; name: string; country: string | null; tag: string | null; subject: string; body: string; followup_days: number | null; followup_subject: string | null; followup_body: string | null; status: string; started_at: string | null };
const inAudience = (k: Campaign, c: Contact) => !STOP.includes(c.status) && (!k.country || c.country === k.country) && (!k.tag || c.tags.includes(k.tag));

/** What a campaign still has to send, and what it already sent. */
export async function campaignPlan(db: SupabaseClient, k: Campaign) {
  let q = db.from("crm_contacts").select("id, email, name, organization, country, status, tags, unsub_token").limit(10000);
  if (k.country) q = q.eq("country", k.country);
  if (k.tag) q = q.contains("tags", [k.tag]);
  const { data: contacts } = await q;
  const { data: sends } = await db.from("crm_sends").select("contact_id, step, sent_at").eq("campaign_id", k.id).limit(20000);
  const s0 = new Map<string, string>(), s1 = new Set<string>();
  for (const s of sends ?? []) (s.step === 0 ? s0.set(s.contact_id, s.sent_at) : s1.add(s.contact_id));
  const all = (contacts ?? []) as Contact[], audience = all.filter((c) => inAudience(k, c));
  const first = audience.filter((c) => !s0.has(c.id) && c.status !== "signed_up" && c.status !== "not_interested");
  const due = Date.now() - (k.followup_days ?? 0) * 86400000;
  const canFollow = (c: Contact) => !!k.followup_days && !!k.followup_body && s0.has(c.id) && !s1.has(c.id) && c.status === "contacted";
  const followNow = audience.filter((c) => canFollow(c) && new Date(s0.get(c.id)!).getTime() <= due);
  const followLater = audience.filter((c) => canFollow(c) && new Date(s0.get(c.id)!).getTime() > due);
  const reached = all.filter((c) => s0.has(c.id));
  return { audience: audience.length, first, followNow, followLater: followLater.length, sent: s0.size, followups: s1.size,
    unsubscribed: reached.filter((c) => c.status === "unsubscribed").length, interested: reached.filter((c) => c.status === "interested").length, signedUp: reached.filter((c) => c.status === "signed_up").length };
}

export const dailyCap = () => Math.max(1, Number(process.env.CRM_DAILY_CAP) || 250);
export async function sentToday(db: SupabaseClient) {
  const start = new Date(); start.setUTCHours(0, 0, 0, 0);
  const { count } = await db.from("crm_sends").select("id", { count: "exact", head: true }).gte("sent_at", start.toISOString());
  return count ?? 0;
}

/** Sends the next e-mails of the active campaigns (first contact, then follow-ups that are due), at most `max` and never past the daily ceiling. */
export async function runCampaigns(db: SupabaseClient, max = 20, onlyId?: string) {
  await syncSignups(db);
  let room = Math.min(max, dailyCap() - (await sentToday(db)));
  const out = { sent: 0, followups: 0, stopped: "" };
  if (room <= 0) { out.stopped = "daily_cap"; return out; }
  let q = db.from("crm_campaigns").select("*").eq("status", "active").order("started_at");
  if (onlyId) q = q.eq("id", onlyId);
  const { data: ks } = await q;
  for (const k of (ks ?? []) as Campaign[]) {
    const plan = await campaignPlan(db, k);
    const queue: [Contact, 0 | 1][] = [...plan.followNow.map((c) => [c, 1] as [Contact, 1]), ...plan.first.map((c) => [c, 0] as [Contact, 0])];
    for (const [c, step] of queue) {
      if (room <= 0) { out.stopped = "limit"; return out; }
      const subject = fillSubject(step ? k.followup_subject || `Re: ${k.subject}` : k.subject, c);
      const ok = await sendEmail(c.email, subject, renderMail(step ? k.followup_body! : k.body, c), { replyTo: process.env.CRM_REPLY_TO || "info@televet.co", unsubscribeUrl: unsubUrl(c.unsub_token) });
      if (!ok) { out.stopped = "provider"; return out; }
      const { error } = await db.from("crm_sends").insert({ campaign_id: k.id, contact_id: c.id, step });
      if (error) continue; // already recorded by a run in parallel
      await addEvent(db, c.id, step ? "followup" : "sent", `${k.name} — ${subject}`, k.id);
      if (c.status === "new") await db.from("crm_contacts").update({ status: "contacted", updated_at: new Date().toISOString() }).eq("id", c.id);
      room--; step ? out.followups++ : out.sent++;
    }
    if (!plan.first.length && !plan.followNow.length && !plan.followLater) await db.from("crm_campaigns").update({ status: "done" }).eq("id", k.id);
  }
  return out;
}
