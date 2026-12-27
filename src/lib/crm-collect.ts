/**
 * Where the team collects clinic contacts on its own (scripts/collect-contacts.ts), and what it may keep there.
 * A country is listed only when a first professional e-mail may be sent without prior consent, with a way to refuse:
 * France (professional addresses, message related to the profession), Belgium (impersonal addresses only),
 * Portugal (companies), Brazil (first professional contact). Germany, Austria and Poland ask for consent before any
 * e-mail, clinics included: collecting addresses there would be collecting addresses we may not write to.
 * Adding a country is a legal decision, to take with Adriana (the tests name the three that must stay out).
 */
import type { ImportRow } from "./crm";
import { isGeneric, WEBMAIL } from "./contact-harvest";

export const CRM_COLLECT: Record<string, { genericOnly: boolean }> = { FR: { genericOnly: false }, BE: { genericOnly: true }, PT: { genericOnly: false }, BR: { genericOnly: false } };
export const COLLECT_TAGS = ["clinica", "osm", "sito", "domicilio", "telemedicina"];
const EMAIL = /^[a-z0-9][a-z0-9._%+-]{0,63}@[a-z0-9.-]{1,180}\.[a-z]{2,}$/;
const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : undefined);

/** What the collecting job sent, checked again on arrival: valid addresses only, known labels only, the country's rule applied. */
export function cleanCollected(rows: unknown, country: string, max = 500): ImportRow[] {
  const rule = CRM_COLLECT[country];
  if (!rule || !Array.isArray(rows)) return [];
  const out: ImportRow[] = [], seen = new Set<string>();
  for (const r of rows.slice(0, max) as Record<string, unknown>[]) {
    const email = typeof r?.email === "string" ? r.email.trim().toLowerCase() : "";
    if (!EMAIL.test(email) || email.length > 80 || seen.has(email)) continue;
    if (rule.genericOnly && (!isGeneric(email) || WEBMAIL.test(email.split("@")[1]))) continue;
    seen.add(email);
    const tags = Array.isArray(r.tags) ? [...new Set(r.tags.map(String).filter((t) => COLLECT_TAGS.includes(t)))] : [];
    out.push({ email, organization: text(r.organization, 160), city: text(r.city, 80), phone: text(r.phone, 40), country, tags });
  }
  return out;
}
