/**
 * Clinics loaded by the team from the admin (a CSV file or a pasted table): they go into the directory, and the ones
 * that come with an e-mail address also become CRM contacts. Parsing is pure and tested; the writes are in importClinics.
 * The directory pages are written when the site is built: a clinic loaded here is on the site after the next publication.
 */
import { createHash } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { slugForListing } from "./directory";
import { importContacts, type ImportRow } from "./crm";
import { slugify } from "./seo";

export type ClinicRow = { name: string; address: string | null; postal_code: string | null; city: string | null; phone: string | null; website: string | null; email: string | null; lat: number | null; lng: number | null };

/** Letters that have no accent to drop: without this, «Straße» and «Wisła» would be cut in two. */
const PLAIN: Record<string, string> = { "ß": "ss", "ł": "l", "ø": "o", "æ": "ae", "œ": "oe", "đ": "d" };
const norm = (x: string | null | undefined) => (x ?? "").toLowerCase().replace(/[ßłøæœđ]/g, (c) => PLAIN[c]).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
/** Column names people really use, in the languages of the site (compared without accents, case or punctuation). */
const ALIAS: Record<keyof ClinicRow, string[]> = {
  name: ["name", "nome", "nom", "nombre", "denominazione", "ragione sociale", "raison sociale", "clinic", "clinica", "clinique", "cabinet", "praxis", "praktijk", "naam", "nazwa", "organization", "organisation", "empresa", "razao social", "nome fantasia"],
  address: ["address", "indirizzo", "via", "adresse", "direccion", "morada", "endereco", "logradouro", "strasse", "adres", "ulica", "street"],
  postal_code: ["postal code", "postal_code", "postcode", "zip", "cap", "code postal", "cp", "codigo postal", "cep", "plz", "postleitzahl", "kod pocztowy"],
  city: ["city", "town", "comune", "citta", "ville", "localidad", "localita", "ciudad", "cidade", "municipio", "stadt", "ort", "plaats", "gemeente", "miasto", "miejscowosc"],
  phone: ["phone", "tel", "telephone", "telefono", "telefone", "telefon", "telefoon"],
  website: ["website", "sito", "sito web", "site web", "site", "url", "web", "webseite", "strona"],
  email: ["email", "e mail", "mail", "courriel", "correo", "correo electronico"],
  lat: ["lat", "latitude", "latitudine", "latitud"], lng: ["lng", "lon", "long", "longitude", "longitudine", "longitud"],
};
const EMAIL = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;

/** A whole CSV text → rows of cells (quoted fields may hold the separator or a line break). */
export function csvRows(text: string): string[][] {
  const t = text.replace(/^\uFEFF/, ""), first = t.split(/\r?\n/, 1)[0] ?? "";
  const n = (c: string) => first.split(c).length - 1, delim = n("\t") > 0 && n("\t") >= n(";") && n("\t") >= n(",") ? "\t" : n(";") > n(",") ? ";" : ",";
  const rows: string[][] = []; let row: string[] = [], cur = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(cur); cur = ""; }
    else if (c === "\n") { row.push(cur.replace(/\r$/, "")); rows.push(row); row = []; cur = ""; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur.replace(/\r$/, "")); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

/** The same clinic written twice (same name with the same postal code, or with the same street) is one clinic. */
export const clinicKeys = (r: { name: string; address?: string | null; postal_code?: string | null }) =>
  [`${norm(r.name)}|p:${norm(r.postal_code)}`, ...(r.address ? [`${norm(r.name)}|a:${norm(r.address)}`] : [])];

/**
 * A table with a header row → clinics. The name column is required; every other column is optional and found by its
 * header, in any order. Rows without a name are counted in `skipped`, rows met twice in `duplicates`.
 */
export function parseClinics(text: string): { rows: ClinicRow[]; skipped: number; duplicates: number; columns: (keyof ClinicRow)[]; error?: "empty" | "no_name_column" } {
  const all = csvRows(text);
  if (!all.length) return { rows: [], skipped: 0, duplicates: 0, columns: [], error: "empty" };
  const head = all[0].map(norm), col: Partial<Record<keyof ClinicRow, number>> = {};
  for (const k of Object.keys(ALIAS) as (keyof ClinicRow)[]) { const i = head.findIndex((h) => ALIAS[k].includes(h)); if (i >= 0) col[k] = i; }
  if (col.name === undefined) return { rows: [], skipped: 0, duplicates: 0, columns: [], error: "no_name_column" };
  const get = (r: string[], k: keyof ClinicRow) => (col[k] === undefined ? null : (r[col[k]!] ?? "").trim() || null);
  const num = (x: string | null) => { const v = x == null ? NaN : Number(x.replace(",", ".")); return Number.isFinite(v) ? v : null; };
  const rows: ClinicRow[] = [], seen = new Set<string>(); let skipped = 0, duplicates = 0;
  for (const r of all.slice(1)) {
    const name = get(r, "name");
    if (!name || name.length < 2) { skipped++; continue; }
    const mail = get(r, "email")?.toLowerCase() ?? null, site = get(r, "website");
    const lat = num(get(r, "lat")), lng = num(get(r, "lng")), placed = lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
    const row: ClinicRow = {
      name: name.slice(0, 160), address: get(r, "address")?.slice(0, 200) ?? null, postal_code: get(r, "postal_code")?.slice(0, 16) ?? null, city: get(r, "city")?.slice(0, 80) ?? null,
      phone: get(r, "phone")?.slice(0, 40) ?? null, website: site ? (/^https?:\/\//i.test(site) ? site : `https://${site}`).slice(0, 200) : null,
      email: mail && EMAIL.test(mail) ? mail : null, lat: placed ? lat : null, lng: placed ? lng : null,
    };
    const keys = clinicKeys(row);
    if (keys.some((k) => seen.has(k))) { duplicates++; continue; }
    keys.forEach((k) => seen.add(k)); rows.push(row);
  }
  return { rows, skipped, duplicates, columns: Object.keys(col) as (keyof ClinicRow)[] };
}

/** What a clinic becomes in the directory. The reference is made from its own data, so loading the same file twice adds nothing. */
export function listingFor(r: ClinicRow, country: string, label: string) {
  const ref = createHash("sha256").update(`${country}|${norm(r.name)}|${norm(r.postal_code)}|${norm(r.address)}`).digest("hex").slice(0, 16);
  return {
    country, name: r.name, address: r.address, postal_code: r.postal_code, city: r.city, lat: r.lat, lng: r.lng, phone: r.phone, website: r.website,
    source: "manual" as const, source_ref: `${norm(label).replace(/ /g, "-").slice(0, 40) || "admin"}:${ref}`, slug: slugForListing(r.name, r.city, ref), last_checked_at: new Date().toISOString(),
  };
}

/** The towns of the clinics, created when they are new, in a few requests whatever the size of the file: town slug → id. */
async function cityIds(db: SupabaseClient, country: string, rows: ClinicRow[]): Promise<Map<string, string>> {
  const towns = new Map<string, { name: string; lat: number | null; lng: number | null }>();
  for (const r of rows) { const slug = r.city ? slugify(r.city) : ""; if (slug && !towns.has(slug)) towns.set(slug, { name: r.city!.trim(), lat: r.lat, lng: r.lng }); }
  const ids = new Map<string, string>(), slugs = [...towns.keys()];
  const read = async (list: string[]) => {
    for (let i = 0; i < list.length; i += 200) {
      const { data, error } = await db.from("cities").select("id, slug").eq("country", country).in("slug", list.slice(i, i + 200));
      if (error) throw new Error(error.message);
      for (const c of data ?? []) ids.set(c.slug, c.id);
    }
  };
  await read(slugs);
  const missing = slugs.filter((x) => !ids.has(x));
  for (let i = 0; i < missing.length; i += 500) {
    const { error } = await db.from("cities").upsert(missing.slice(i, i + 500).map((slug) => ({ country, slug, ...towns.get(slug)! })), { onConflict: "country,slug", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }
  await read(missing);
  return ids;
}

export type ClinicImport = { country: string; label: string; tags: string[]; toDirectory: boolean; toCrm: boolean; dry?: boolean };
/** Loads parsed clinics: new ones into the directory, e-mail addresses into the CRM. With `dry`, only counts. */
export async function importClinics(db: SupabaseClient, rows: ClinicRow[], o: ClinicImport) {
  const out = { listings: { added: 0, known: 0 }, contacts: { added: 0, known: 0, updated: 0, withEmail: rows.filter((r) => r.email).length } };
  if (o.toDirectory) {
    const have = new Set<string>();
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from("directory_listings").select("name, address, postal_code").eq("country", o.country).order("id").range(from, from + 999);
      if (error) throw new Error(error.message);
      for (const e of data ?? []) clinicKeys(e).forEach((k) => have.add(k));
      if (!data || data.length < 1000) break;
    }
    const fresh = rows.filter((r) => !clinicKeys(r).some((k) => have.has(k)));
    out.listings.known = rows.length - fresh.length; out.listings.added = fresh.length;
    if (!o.dry) {
      const city = await cityIds(db, o.country, fresh);
      const list = fresh.map((r) => ({ ...listingFor(r, o.country, o.label), city_id: (r.city && city.get(slugify(r.city))) || null }));
      for (let i = 0; i < list.length; i += 500) {
        const { error } = await db.from("directory_listings").upsert(list.slice(i, i + 500), { onConflict: "source,source_ref", ignoreDuplicates: true });
        if (error) throw new Error(error.message);
      }
    }
  }
  if (o.toCrm) {
    const mails: ImportRow[] = rows.filter((r) => r.email).map((r) => ({ email: r.email!, organization: r.name, phone: r.phone ?? undefined, city: r.city ?? undefined, country: o.country }));
    if (o.dry) {
      const known = new Set<string>();
      for (let i = 0; i < mails.length; i += 200) { const { data } = await db.from("crm_contacts").select("email").in("email", mails.slice(i, i + 200).map((m) => m.email)); for (const c of data ?? []) known.add(c.email); }
      const unique = new Set(mails.map((m) => m.email));
      out.contacts.known = [...unique].filter((e) => known.has(e)).length; out.contacts.added = unique.size - out.contacts.known;
    } else {
      const seen = new Set<string>(), unique = mails.filter((m) => !seen.has(m.email) && seen.add(m.email));
      const r = await importContacts(db, unique, { country: o.country, tags: o.tags, source: o.label });
      out.contacts.added = r.added; out.contacts.known = r.known; out.contacts.updated = r.updated;
    }
  }
  return out;
}
