/**
 * Where the team collects clinic contacts on its own (scripts/collect-contacts.ts), and what it may keep there.
 * A country is listed only when a first professional e-mail may be sent without prior consent, with a way to refuse:
 * France (professional addresses, message related to the profession), Belgium (impersonal addresses only),
 * Portugal (companies), Brazil (first professional contact). Germany, Austria and Poland ask for consent before any
 * e-mail, clinics included: collecting addresses there would be collecting addresses we may not write to.
 * Adding a country is a legal decision, to take with Adriana (the tests name the three that must stay out).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ImportRow } from "./crm";
import { isGeneric, WEBMAIL } from "./contact-harvest";

export const CRM_COLLECT: Record<string, { genericOnly: boolean }> = { FR: { genericOnly: false }, BE: { genericOnly: true }, PT: { genericOnly: false }, BR: { genericOnly: false } };
export const COLLECT_TAGS = ["clinica", "osm", "sito", "domicilio", "telemedicina"];
const EMAIL = /^[a-z0-9][a-z0-9._%+-]{0,63}@[a-z0-9.-]{1,180}\.[a-z]{2,}$/;
const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : undefined);

/** What the collecting job sent, checked again on arrival: valid addresses only, known labels only, the country's rule applied. */
export type Collected = ImportRow & { ref?: string };
const REF = /^(node|way|relation)\/[0-9]{1,15}$/;
export function cleanCollected(rows: unknown, country: string, max = 500): Collected[] {
  const rule = CRM_COLLECT[country];
  if (!rule || !Array.isArray(rows)) return [];
  const out: Collected[] = [], seen = new Set<string>();
  for (const r of rows.slice(0, max) as Record<string, unknown>[]) {
    const email = typeof r?.email === "string" ? r.email.trim().toLowerCase() : "";
    if (!EMAIL.test(email) || email.length > 80 || seen.has(email)) continue;
    if (rule.genericOnly && (!isGeneric(email) || WEBMAIL.test(email.split("@")[1]))) continue;
    seen.add(email);
    const tags = Array.isArray(r.tags) ? [...new Set(r.tags.map(String).filter((t) => COLLECT_TAGS.includes(t)))] : [];
    out.push({ email, organization: text(r.organization, 160), city: text(r.city, 80), phone: text(r.phone, 40), country, tags, ...(typeof r.ref === "string" && REF.test(r.ref) ? { ref: r.ref } : {}) });
  }
  return out;
}

/**
 * The town of a contact whose clinic gives none on the map: the one our directory already holds for that same clinic
 * (directory_listings, loaded from the same map, where each clinic was attached to its town). Read in a few queries,
 * only for the rows that need it.
 */
export async function townsFromDirectory(db: SupabaseClient, country: string, rows: Collected[]): Promise<number> {
  const need = rows.filter((r) => !r.city && r.ref);
  let n = 0;
  for (let i = 0; i < need.length; i += 200) {
    const part = need.slice(i, i + 200);
    const { data } = await db.from("directory_listings").select("source_ref, city").eq("country", country).eq("source", "osm").in("source_ref", part.map((r) => r.ref!));
    const town = new Map((data ?? []).map((d) => [String(d.source_ref), text(d.city, 80)]));
    for (const r of part) { const c = town.get(r.ref!); if (c) { r.city = c; n++; } }
  }
  return n;
}
